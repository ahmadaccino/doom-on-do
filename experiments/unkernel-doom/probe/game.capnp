using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (
  services = [(name = "main", worker = (
    modules = [
      (name = "game-bundle.mjs", esModule = embed "game-bundle.mjs"),
      (name = "kernel.wasm", wasm = embed "kernel.wasm"),
      (name = "jspi.wasm", wasm = embed "jspi.wasm"), (name = "doom.elf", data = embed "doom.elf"), (name = "doom.wad", data = embed "doom.wad")
    ],
    compatibilityDate = "2026-11-30",
    bindings = [(name = "PROOF_KEY", text = "local-test"),(name = "PROOF", durableObjectNamespace = (className = "LinuxProof"))],
    durableObjectNamespaces = [(className = "LinuxProof", uniqueKey = "doom-proof", enableSql = true)],
    durableObjectStorage = (inMemory = void),
  ))],
  sockets = [(name = "http", address = "127.0.0.1:8798", http = (), service = "main")],
);
