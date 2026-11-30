<p align="center">
  <img src="docs/doom-on-a-durable-object.webp" alt="DOOM on a Durable Object. E1M1 gameplay streamed from the Linux guest." width="680">
</p>

<p align="center">
  A Cloudflare Durable Object boots Linux, launches the ARM64 game, and streams the framebuffer to your browser. No container.
</p>

<p align="center">
  <a href="#how-it-works">How it works</a> · <a href="#run-it-locally">Run it locally</a> · <a href="https://github.com/ahmadaccino/doom-on-do/tree/experiment/unkernel-doom/experiments/unkernel-doom">Browse the Linux source</a>
</p>

## How it works

DOOM is a **statically linked ARM64 Linux executable**, not a Wasm port of the game. The Durable Object runs [Unkernel](https://github.com/pithings/unkernel), a Linux kernel compiled to WebAssembly. The game runs as a process inside that guest. The browser only draws the video frames and sends controls.

```text
Browser controls → WebSocket → Durable Object → Linux input → DOOM
Browser canvas   ← WebSocket ← Durable Object ← /dev/fb0   ← DOOM
```

### Boot Linux and start the game

The outer Worker serves the static player and authenticates the WebSocket before routing it to the Durable Object. The object boots a Linux guest with one CPU and 64 MiB of guest memory, with the guest JIT off. It starts [doomgeneric](https://github.com/ozkl/doomgeneric) as a regular Linux process with the shareware WAD and drops straight into E1M1.

[Guest startup →](https://github.com/ahmadaccino/doom-on-do/blob/experiment/unkernel-doom/experiments/unkernel-doom/probe/game.mjs)

### Send input and advance the clock

WASD, arrow keys, and clicks travel over the socket as key state. The Durable Object turns them into Linux evdev events, queuing short presses so they aren't lost between frames. It sends clock ticks over the game's stdin so the port doesn't depend on guest sleep behavior in the Worker runtime.

[Durable Object and input loop →](https://github.com/ahmadaccino/doom-on-do/blob/experiment/unkernel-doom/experiments/unkernel-doom/probe/play-worker.mjs)

### Stream the framebuffer back

The guest draws to `/dev/fb0`. The host reads each 320 × 200 frame, packs it as RGB, gzips it, and sends it over the same WebSocket. The player decompresses the frame and draws it to a canvas. It never downloads the kernel, the game, or the WAD.

[Browser player →](https://github.com/ahmadaccino/doom-on-do/blob/experiment/unkernel-doom/experiments/unkernel-doom/probe/stream-player.mjs)

## Run it locally

Use the [Linux build guide](https://github.com/ahmadaccino/doom-on-do/tree/experiment/unkernel-doom/experiments/unkernel-doom#reproduce-in-local-workerd) to compile the guest, launch it with `workerd`, and play in a browser. It also includes two smoke tests: one boots Linux and runs a small ARM64 executable; the other injects input into DOOM and verifies that the framebuffer changes.

**Controls:** W/S move, A/D strafe, arrows turn or move, click or Ctrl fires, and Space opens doors. On touch screens, use the on-screen controls.

The deployed Linux build is a single-seat demo with three-minute sessions, no saves, and no audio. The hosted play key is private; the local build uses its own test key.

## The original direct-Wasm build

The code on `main` is the original demo. It runs the game engine directly as Wasm in the Durable Object, without a Linux guest. Use this build if you want a quicker setup. Its engine and shareware assets are fetched from a pinned release and verified, not checked into the repo.

```sh
npm ci
cp .dev.vars.example .dev.vars
npm run dev
```

Requires Node.js 22 or later. Open [localhost:8787/#local-demo-only](http://localhost:8787/#local-demo-only). Select **Start game**, then press Enter to navigate the game menu.

To publish your own direct-Wasm instance, set a unique Worker name in [`wrangler.json`](wrangler.json), authenticate with Wrangler, and run:

```sh
npm run deploy
npx wrangler secret put PLAY_KEY
```

Use a random key, such as one generated with `openssl rand -hex 24`, and open the Worker URL with `#<your-key>` appended. The fragment isn't part of the page request; the player sends the key to the same-origin frame endpoint. Anyone with the full URL can share that single session, so keep it private.

## Contributing

Run `npm test` on `main` to check the direct-Wasm engine, frame changes, and player controls. See [`worker.mjs`](worker.mjs) for the Durable Object, [`engine.mjs`](engine.mjs) for the Wasm adapter, and [`ui/`](ui/) for the player. Do not commit keys or commercial WADs.

## License and credits

The app source is [AGPL-3.0-only](LICENSE). The Linux experiment notes the [guest components and their licenses](https://github.com/ahmadaccino/doom-on-do/tree/experiment/unkernel-doom/experiments/unkernel-doom); the original demo uses [doom.wasm v0.1.0](https://github.com/jacobenget/doom.wasm/releases/tag/v0.1.0) and its [corresponding source](https://github.com/jacobenget/doom.wasm/tree/24bb772900cc16f4c62e28ff16ea2d80f99389e6). DOOM, its game data, and the depicted artwork belong to their respective rights holders and are not relicensed with this repo.

The player uses [Fluid Functionalism](https://www.fluidfunctionalism.com/docs) components and Inter Variable. See [`LICENSES/`](LICENSES/) for the MIT and SIL Open Font License notices.
