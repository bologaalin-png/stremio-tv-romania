const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const bencode = require("bencode");

const app = express();
app.disable("x-powered-by");
app.use(express.urlencoded({ extended: false, limit: "16kb" }));
app.use(express.json({ limit: "16kb" }));

// Log HTTP requests without exposing addon tokens, query strings, or credentials.
app.use((req, res, next) => {
  const startedAt = Date.now();
  const safePath = req.path.startsWith("/addon/") ? "/addon/[redacted]" + req.path.slice(req.path.indexOf("/", 7)) : req.path;
  res.on("finish", () => {
    console.log(`HTTP ${req.method} ${safePath} -> ${res.statusCode} (${Date.now() - startedAt}ms)`);
  });
  next();
});

const PORT = Number(process.env.PORT || 7000);
const HOST = process.env.HOST || "0.0.0.0";
const ADDON_TOKEN = process.env.ADDON_TOKEN || "";
const CONFIG_PATH = path.join(__dirname, "config.json");
const API = "https://filelist.io/api.php";
const CACHE = new Map();
const CACHE_MS = 60 * 1000;

function isFilelistHost(host) {
  return host === "filelist.io" || host === "filelist.ro" || host.endsWith(".filelist.io") || host.endsWith(".filelist.ro");
}

function readConfig() {
  const username = process.env.FILELIST_USERNAME;
  const passkey = process.env.FILELIST_PASSKEY;
  if (username && passkey) return { username, passkey };
  try { return JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8")); }
  catch { return null; }
}

function authorized(req) {
  const token = String(req.params.token || "");
  if (!ADDON_TOKEN || token.length !== ADDON_TOKEN.length) return false;
  return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(ADDON_TOKEN));
}

function requireAddonToken(req, res, next) {
  if (!authorized(req)) return res.status(404).json({ streams: [] });
  next();
}
function html(message = "") {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Filelist Stream setup</title><style>
  body{font:16px system-ui;max-width:520px;margin:32px auto;padding:0 16px;background:#10141c;color:#f4f6fb}
  input,button{box-sizing:border-box;width:100%;padding:13px;margin:8px 0;border-radius:8px;border:1px solid #485267}
  input{background:#1b2330;color:white}button{background:#5b8cff;color:white;font-weight:700}
  .note{color:#bac5d8;font-size:14px;line-height:1.5}.msg{color:#9fe2b0}
  </style></head><body><h2>Filelist Stream</h2>
  <p>Setările rămân local pe telefon, în folderul addonului. Nu introduce datele pe un site terț.</p>
  <form method="post" action="/save">
  <label>Username Filelist</label><input name="username" autocomplete="username" required>
  <label>Passkey Filelist</label><input name="passkey" type="password" autocomplete="off" required>
  <button type="submit">Salvează local</button></form>
  <p class="msg">${message}</p>
  <p class="note">Folosește numai materiale pentru care ai drept de acces și redare. Oprește serverul când nu folosești Stremio.</p>
  <p><a style="color:#9bbaff" href="/manifest.json">Deschide manifestul addonului</a></p></body></html>`;
}

app.get("/", (_req, res) => res.redirect("/configure"));
app.get("/configure", (_req, res) => {
  if (process.env.ADDON_TOKEN || process.env.RENDER) {
    return res.type("html").send("<!doctype html><meta name=\"viewport\" content=\"width=device-width\"><h2>Filelist Stream este configurat.</h2><p>Datele contului sunt încărcate securizat din variabilele private ale serviciului.</p>");
  }
  res.type("html").send(html());
});

// Stremio opens this path when the manifest advertises behaviorHints.configurable.
app.get("/addon/:token/configure", requireAddonToken, (_req, res) => {
  res.set("Cache-Control", "no-store").type("html").send(
    "<!doctype html><html><head><meta name=\"viewport\" content=\"width=device-width\"><title>Filelist Stream</title></head><body style=\"font:16px system-ui;max-width:520px;margin:32px auto;padding:0 16px\"><h2>Filelist Stream este configurat</h2><p>Datele contului Filelist sunt încărcate securizat de pe server. Nu trebuie să introduci parola aici.</p><p>Poți reveni în Stremio și căuta un film.</p></body></html>"
  );
});

app.post("/save", (req, res) => {
  if (process.env.ADDON_TOKEN || process.env.RENDER) return res.sendStatus(404);
  const username = String(req.body.username || "").trim();
  const passkey = String(req.body.passkey || "").trim();
  if (!username || !passkey || username.length > 100 || passkey.length > 200) {
    return res.status(400).type("html").send(html("Date invalide."));
  }
  fs.writeFileSync(CONFIG_PATH, JSON.stringify({ username, passkey }), { mode: 0o600 });
  res.type("html").send(html("Datele au fost salvate pe telefon. Poți instala addonul din Stremio."));
});

app.get("/addon/:token/manifest.json", requireAddonToken, (_req, res) => {
  res.set("Access-Control-Allow-Origin", "*").json({
    id: "community.filelist.stream",
    version: "0.2.0",
    name: "Filelist Stream",
    description: "Căutare privată în contul Filelist și surse torrent pentru Stremio.",
    resources: ["stream"],
    types: ["movie", "series"],
    idPrefixes: ["tt"],
    behaviorHints: { configurable: true }
  });
});

app.options("*", (_req, res) => res.set("Access-Control-Allow-Origin", "*").sendStatus(204));

function sendError(res, code, message) {
  res.set("Access-Control-Allow-Origin", "*").status(code).json({ streams: [], error: message });
}

async function filelistSearch(query, type, season, episode) {
  const cfg = readConfig();
  if (!cfg) throw new Error("Lipsesc FILELIST_USERNAME și FILELIST_PASSKEY din configurarea privată a serviciului.");
  const url = new URL(API);
  url.searchParams.set("username", cfg.username);
  url.searchParams.set("passkey", cfg.passkey);
  url.searchParams.set("action", "search-torrents");
  url.searchParams.set("type", type);
  url.searchParams.set("query", query);
  if (season !== undefined) url.searchParams.set("season", String(season));
  if (episode !== undefined) url.searchParams.set("episode", String(episode));
  url.searchParams.set("output", "json");

  const response = await fetch(url, { headers: { "User-Agent": "FilelistStream-local-addon/0.1" } });
  if (!response.ok) throw new Error(`Filelist API HTTP ${response.status}`);
  const body = await response.text();
  let data;
  try { data = JSON.parse(body); } catch { throw new Error("Răspuns Filelist neașteptat; verifică API-ul și datele contului."); }
  if (!Array.isArray(data)) {
    if (data && (data.error || data.message)) throw new Error(String(data.error || data.message));
    return [];
  }
  return data;
}

function toBuffer(value) {
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof Uint8Array) return Buffer.from(value);
  return Buffer.from(String(value || ""));
}

async function torrentMetadata(downloadLink) {
  if (!downloadLink) throw new Error("Rezultatul nu conține download_link.");
  const cfg = readConfig();
  const u = new URL(downloadLink, "https://filelist.io");
  // Credentials are sent only to Filelist domains; reject unexpected hosts.
  if (!isFilelistHost(u.hostname)) throw new Error("Link de torrent dintr-un domeniu neașteptat.");
  const response = await fetch(u, {
    headers: {
      "User-Agent": "FilelistStream-local-addon/0.1",
      "Authorization": "Basic " + Buffer.from(`${cfg.username}:${cfg.passkey}`).toString("base64")
    },
    redirect: "follow"
  });
  const finalHost = new URL(response.url || u.href).hostname;
  if (!isFilelistHost(finalHost)) throw new Error(`Redirecționare către domeniul ${finalHost}, nepermis momentan.`);
  if (!response.ok) throw new Error(`Nu am putut obține metadatele torrentului (HTTP ${response.status}).`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > 5 * 1024 * 1024) throw new Error("Fișierul de metadate este neobișnuit de mare; refuzat.");
  const decoded = bencode.decode(bytes);
  if (!decoded || !decoded.info) throw new Error("Metadate torrent invalide.");
  const infoHash = crypto.createHash("sha1").update(bencode.encode(decoded.info)).digest("hex");
  const trackers = [];
  if (decoded.announce) trackers.push(toBuffer(decoded.announce).toString());
  if (Array.isArray(decoded["announce-list"])) {
    for (const tier of decoded["announce-list"]) {
      if (Array.isArray(tier)) for (const t of tier) trackers.push(toBuffer(t).toString());
      else trackers.push(toBuffer(tier).toString());
    }
  }
  const privateFlag = decoded.info.private === 1 || toBuffer(decoded.info.private).toString() === "1";
  return { infoHash, trackers: [...new Set(trackers)].filter(x => x.startsWith("http://") || x.startsWith("https://") || x.startsWith("udp://")), privateFlag };
}

app.get("/addon/:token/stream/:type/:id.json", requireAddonToken, async (req, res) => {
  res.set("Access-Control-Allow-Origin", "*");
  try {
    const { type, id } = req.params;
    if (!["movie", "series"].includes(type)) return sendError(res, 400, "Tip neacceptat.");
    const cacheKey = `${type}:${id}`;
    const cached = CACHE.get(cacheKey);
    if (cached && Date.now() - cached.at < CACHE_MS) return res.json({ streams: cached.streams });

    const parts = id.split(":");
    const imdb = parts[0].startsWith("tt") && /^[0-9]+$/i.test(parts[0].slice(2)) ? parts[0] : null;
    const season = type === "series" && /^[0-9]+$/.test(parts[1] || "") ? Number(parts[1]) : undefined;
    const episode = type === "series" && /^[0-9]+$/.test(parts[2] || "") ? Number(parts[2]) : undefined;
    const rows = imdb
      ? await filelistSearch(imdb, "imdb", season, episode)
      : await filelistSearch(id, "name");
    console.log(`Filelist search: type=${type}, queryType=${imdb ? "imdb" : "name"}, results=${rows.length}`);

    const streams = [];
    let privateCount = 0;
    for (const row of rows.slice(0, 8)) {
      try {
        const meta = await torrentMetadata(row.download_link);
        if (!meta.infoHash) {
          console.log("Torrent metadata: missing infoHash");
          continue;
        }
        if (meta.privateFlag) privateCount++;
        console.log(`Torrent metadata: OK, privateFlag=${meta.privateFlag ? 1 : 0}, trackers=${meta.trackers.length}`);
        streams.push({
          name: `Filelist · ${row.freeleech ? "Freeleech · " : ""}${row.name || "Torrent"}`,
          description: `${row.size || ""} bytes · seeders: ${row.seeders ?? "?"} · leechers: ${row.leechers ?? "?"}`,
          infoHash: meta.infoHash,
          sources: meta.trackers.map(t => `tracker:${t}`),
          behaviorHints: { bingeGroup: "filelist-stream" }
        });
      } catch (e) {
        console.error("Torrent metadata skipped:", e.message);
      }
    }
    CACHE.set(cacheKey, { at: Date.now(), streams });
    console.log(`Stremio response: streams=${streams.length}, privateTorrents=${privateCount}`);
    res.json({ streams });
  } catch (e) {
    console.error("Addon request failed:", e.message);
    res.status(200).json({ streams: [] });
  }
});

app.get("/health", (_req, res) => res.status(200).send("ok"));

app.listen(PORT, HOST, () => {
  console.log(`Filelist Stream listening on ${HOST}:${PORT}`);
});
