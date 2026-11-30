# Native ARM64 DOOM inside Unkernel

This experiment is separate from the direct Wasm DOOM on main. The Durable Object runs a Linux kernel compiled to Wasm. The game itself is a statically linked ARM64 Linux ELF, executed by Unkernel with the guest JIT disabled. The guest draws to /dev/fb0, takes keys through evdev, and uses host-paced stdin ticks. The browser renders gzip-compressed frames sent over a private WebSocket from the Durable Object.

## Reproduce in local workerd

Requires Node 24, Python 3, curl, make, tar, and Zig (tested with the `@ryoppippi/zig-linux-x64` 0.14.0-dev.2456+a68119f8f; set `ZIG` if it is not on PATH).

From the repository root, run `npm ci && npm run build`. Then:

```sh
cd experiments/unkernel-doom
npm ci
bash build.sh
node_modules/.bin/workerd serve probe/game.capnp
```

Open http://127.0.0.1:8798/#local-test to play, or run:

```sh
curl -H 'Authorization: Bearer local-test' http://127.0.0.1:8798/proof
curl -H 'Authorization: Bearer local-test' http://127.0.0.1:8798/game-proof
```

The first test suspends and resumes a Wasm function across an actual host timer, boots Linux, and runs a small standalone ARM64 ELF. The second loads the DOOM ARM64 ELF, checks the framebuffer, injects guest keyboard events, and checks different frame digests. The player starts in E1M1. W and S move, A and D strafe, and a primary click in the game fires; arrow keys, Ctrl, Space, and touch buttons are also supported. It is a single-seat demo, no saves or audio, with a three-minute game stream per connection. The test URL uses a local-only key; the actual Cloudflare deployment has a separately configured secret.

No kernel, game's ELF build, IWAD, or live key is checked in. The build pins [Unkernel](https://github.com/pithings/unkernel/releases/tag/v0.3.0-261129-61519ce), [doomgeneric](https://github.com/ozkl/doomgeneric/tree/e257a09527062bfb986b6e5e0780839b6cbd5b71), and verifies the shareware IWAD pulled out of a pinned upstream release. Unkernel's SDK is MIT and kernel GPL-2.0; the guest adapter is distributed under GPL-2.0-or-later with doomgeneric. Doom game data remains under the original terms.
