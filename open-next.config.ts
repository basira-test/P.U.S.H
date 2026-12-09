import { defineCloudflareConfig } from "@opennextjs/cloudflare";
// اختياري: لتفعيل كاش ISR عبر Cloudflare R2، أزل التعليق عن السطر التالي ومرّره داخل defineCloudflareConfig
// import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";

export default defineCloudflareConfig({
  // incrementalCache: r2IncrementalCache,
});
