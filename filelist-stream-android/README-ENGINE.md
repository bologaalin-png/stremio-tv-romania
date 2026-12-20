# Filelist Stream Engine — experimental

Separate Docker-based server-side torrent engine. The current service remains untouched.

- Node/Express addon searches Filelist and retrieves authorized .torrent files.
- aria2 handles private torrent transfers on the server.
- Completed video files are served over HTTP with byte-range support.
- Torrent data is stored on a persistent disk.

Deploy as a NEW Render Blueprint using render-engine.yaml. This requires a paid Render instance and persistent disk. Set FILELIST_USERNAME, FILELIST_PASSKEY, ADDON_TOKEN (new secret, not the token previously exposed in chat), and PUBLIC_URL (the new HTTPS service URL).

This experimental first version downloads the selected torrent to completion before serving the video; it does not provide progressive playback while downloading. Storage is limited to the configured disk. Seed availability and private tracker reachability still matter. Use only content you are authorized to access and stream.
