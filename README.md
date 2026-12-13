# Last Hope — Native Stockfish 17 Cloud Backend (Top-10 / ~3600+ Elo)

This bundle compiles and runs **native multi-core C++ Stockfish 17** on a cloud server, giving **Last Hope** genuine Top-10 engine strength (~3600+ Elo depending on server CPU cores) accessible from any mobile phone or browser.

## Deploy in Minutes (Render / Railway / Fly.io)
1. Unzip `last_hope_top10_cloud.zip` and push the folder to a GitHub repo (or use `flyctl launch` directly).
2. Create a new **Web Service** on **Render.com**, **Railway.app**, or **Fly.io** and select **Docker** runtime (it uses the included `Dockerfile` to compile Stockfish 17 automatically).
3. Open your live public URL on any phone or desktop—the frontend automatically calls `/api/move` on your native Stockfish 17 server (with Cloud NNUE + 7-piece Syzygy + WASM fallback).
