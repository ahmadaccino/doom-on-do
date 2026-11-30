# DOOM on a Durable Object

The classic DOOM engine runs in WebAssembly **inside one Cloudflare Durable Object**. The browser draws streamed RGB frames and sends keyboard or touch input; it never downloads or executes the engine. No Cloudflare Containers or Linux guest.

The player uses the actual [Fluid Functionalism](https://www.fluidfunctionalism.com/docs) Button, Badge, and KeyCaps registry sources, shared surface tokens, and Inter Variable. The build renders them to HTML, so the browser needs no React bundle.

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

## How it works

1. The Worker serves the player and checks the key on each frame request.
2. A single SQLite-backed Durable Object owns the WASM instance, advances the game clock, applies input, and compresses each 320 × 200 frame.
3. The browser decompresses frames and paints to a canvas. There's no background game loop when nobody requests frames.

This is a one-session demo, not multiplayer. Anyone with the same play link shares the same running game. It has no sound or saves. The session can reset after ten minutes of inactivity, eviction, or redeployment. Do not publish your play key as a public demo.

## Contributing

Run `npm test` to build the player and check the real WASM engine, frame changes, and generated controls. See `worker.mjs` for the Durable Object, `engine.mjs` for the WebAssembly adapter, and `ui/` for the player. Never commit credentials or commercial WADs.

## License and credits

The app source is AGPL-3.0-only. The [doom.wasm v0.1.0](https://github.com/jacobenget/doom.wasm/releases/tag/v0.1.0) upstream engine has [corresponding source](https://github.com/jacobenget/doom.wasm/tree/24bb772900cc16f4c62e28ff16ea2d80f99389e6); DOOM and the game content belong to their respective rights holders. The small cover image is a screenshot from this demo and is not relicensed as app source.

Fluid Functionalism's vendored component sources remain MIT-licensed. Inter is licensed under the SIL Open Font License. See `LICENSES/`.
