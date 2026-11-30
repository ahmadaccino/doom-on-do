# DOOM on a Durable Object

Two ways to run DOOM on Cloudflare without a container: boot Linux and launch a normal game executable, or run the original direct-Wasm port.

![ARM64 Linux DOOM gameplay streamed from a Cloudflare Durable Object](docs/linux-doom.webp)

## How the Linux build works

**The game is an ARM64 Linux executable. The kernel runs as WebAssembly; the game is not compiled to Wasm.** A Cloudflare Durable Object boots [Unkernel](https://github.com/pithings/unkernel) and runs the game inside that Linux guest. There is no Cloudflare Container, and the browser never executes DOOM.

```text
Browser        ── key / click state ──▶ Worker ──▶ Durable Object
Browser canvas ◀── gzip RGB frames ──── Worker ◀── Durable Object
                                                          ▲
                                           Linux framebuffer /dev/fb0
                                                          ▲
                                                 ARM64 Linux DOOM
```

1. **Boot the guest.** The Worker serves a static player and authenticates the WebSocket upgrade before forwarding it to the Durable Object. The object boots Unkernel with one CPU, 64 MiB of guest memory, and the guest JIT disabled.
2. **Run DOOM as a Linux process.** The guest starts a statically linked ARM64 [doomgeneric](https://github.com/ozkl/doomgeneric) ELF with the shareware IWAD and loads E1M1. It writes pixels to `/dev/fb0` and reads key events through Linux evdev.
3. **Drive the game clock from the host.** The Durable Object feeds elapsed-time ticks to the guest over stdin. This avoids depending on guest sleep and clock behavior in the Worker runtime. Keyboard and click state travel over the same WebSocket, with short presses queued so they survive the next tick.
4. **Send pixels, not the game.** The object turns the framebuffer into 320 × 200 RGB, gzips each frame, and sends it over the socket. The browser decompresses those bytes and paints a canvas. WASD moves and strafes; a primary click fires.

The Linux demo has one active seat, a three-minute session limit, and no audio or saves. The private play URL is a credential and isn't published here. See the [Linux experiment source and local reproduction steps](https://github.com/ahmadaccino/doom-on-do/tree/experiment/unkernel-doom/experiments/unkernel-doom). The linked guide includes a kernel boot and standalone ARM64 ELF check, plus a game test that verifies input changes the framebuffer.

## Original direct-Wasm demo

The rest of this README documents the simpler version on `main`. In that version, the game engine itself is compiled to Wasm and runs directly in the Durable Object, with no Linux guest. The browser still draws streamed frames and handles input. The player uses [Fluid Functionalism](https://www.fluidfunctionalism.com/docs) registry components, shared surface tokens, and Inter Variable. The build renders HTML and ships no React bundle.

## Run locally

Requires Node.js 22 or later and npm.

```sh
npm ci
cp .dev.vars.example .dev.vars
npm run dev
```

Open [localhost:8787/#local-demo-only](http://localhost:8787/#local-demo-only). Press **Start game** and use Enter to navigate the game menu. Arrow keys move and turn, Ctrl fires, and Space opens doors. On touch screens use the buttons below the canvas.

The setup fetches the pinned upstream shareware build and checks its SHA-256. It does not commit the engine binary, game data, or credentials.

## Deploy your own copy

Use a Cloudflare account with Workers and SQLite-backed Durable Objects. Change the Worker name in `wrangler.json` if the existing name is already used in your account. Authenticate with Wrangler, build and deploy, then set a strong key as a Worker secret:

```sh
npm run deploy
npx wrangler secret put PLAY_KEY
```

Generate an independent random key, for example with `openssl rand -hex 24`. Open the Worker URL and append `#` followed by that key. Treat the full URL as a credential. The fragment isn't sent in the page request; the browser sends the key only to the same-origin frame endpoint as a bearer token. The endpoint stays locked until `PLAY_KEY` is configured.

## How the direct-Wasm demo works

1. The Worker serves the player and checks the key on each frame request.
2. A single SQLite-backed Durable Object owns the WASM instance, advances the game clock, applies input, and compresses each 320 × 200 frame.
3. The browser decompresses frames and paints to a canvas. There's no background game loop when nobody requests frames.

This is a one-session demo, not multiplayer. Anyone with the same play link shares the same running game. It has no sound or saves. The session can reset after ten minutes of inactivity, eviction, or redeployment. Do not publish your play key as a public demo.

## Contributing

Run `npm test` to build the player and check the real WASM engine, frame changes, and generated controls. See `worker.mjs` for the Durable Object, `engine.mjs` for the WebAssembly adapter, and `ui/` for the player. Never commit credentials or commercial WADs.

## License and credits

The app source is AGPL-3.0-only. The [doom.wasm v0.1.0](https://github.com/jacobenget/doom.wasm/releases/tag/v0.1.0) upstream engine has [corresponding source](https://github.com/jacobenget/doom.wasm/tree/24bb772900cc16f4c62e28ff16ea2d80f99389e6); DOOM and the game content belong to their respective rights holders. The small cover image is a screenshot from this demo and is not relicensed as app source.

Fluid Functionalism's vendored component sources remain MIT-licensed. Inter is licensed under the SIL Open Font License. See `LICENSES/`.
