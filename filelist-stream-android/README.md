# Filelist Stream — cloud deployment prototype

## What it does
- Runs the Stremio addon as a public HTTPS web service on Render.
- Reads Filelist credentials from private environment variables; credentials are not committed to GitHub.
- Requires a private addon token in the URL so other people cannot use the service with your Filelist account.
- Searches Filelist through its API, reads torrent metadata in memory, calculates the info hash, and returns tracker sources to Stremio.
- Stremio's torrent engine performs the peer-to-peer transfer.

## Deploy on Render
1. Sign in to Render and choose **New → Blueprint**.
2. Connect the GitHub repository `bologaalin-png/stremio-tv-romania`.
3. Render detects the root `render.yaml` and creates the web service.
4. When prompted, enter these three private environment variables:
   - `FILELIST_USERNAME`: your Filelist username.
   - `FILELIST_PASSKEY`: your Filelist passkey.
   - `ADDON_TOKEN`: a long random hexadecimal token (at least 32 characters). Keep it private; it becomes part of your Stremio addon URL.
5. Deploy. Wait for the service to become Live.
6. Your addon manifest URL is:
   `https://YOUR-SERVICE.onrender.com/addon/YOUR_ADDON_TOKEN/manifest.json`
   Replace the host with your Render service hostname and the token with the exact value you set in Render. Add this URL in Stremio.

## Important limitations
- This is P2P torrent streaming through Stremio, not cloud streaming. Render only hosts the addon API; it does not download, seed, or proxy video files.
- Stremio may store temporary data while playing torrents.
- Render's free web service can sleep after inactivity and cold starts can delay addon requests. Check current Render plan limits before relying on it.
- This prototype has not yet passed a live Filelist authentication test or a Stremio Android playback test.
- Filelist may change its API, download-link format, authentication, or tracker policy.
- Use only content you are authorized to access and stream.

## Security
- Never commit Filelist credentials or the addon token to GitHub.
- Do not share the manifest URL: it contains the addon token.
- Rotate the token and Filelist passkey if the URL or credentials are exposed.
- Cloud configuration disables the public local credential form.
