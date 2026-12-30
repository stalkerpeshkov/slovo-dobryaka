import { bindings, exports, defineConfig } from "cf/config";
export default defineConfig({
 worker: {
  name: "slovo-dobryaka",
  entrypoint: "./worker.js",
  compatibilityDate: "2026-12-29",
  workersDev: true, triggers: [], exports: { FortuneHistory: exports.durableObject({storage:"sqlite"}) },
  env: { BOT_USERNAME: bindings.text("SlovoDobryakaAgent"), WEBHOOK_SECRET: bindings.secret(), HISTORY: bindings.durableObject({worker:"slovo-dobryaka",exportName:"FortuneHistory"}) },
  observability: { enabled: true, logs: { enabled: true, invocationLogs: false }, traces: { enabled: true } }
 }
});