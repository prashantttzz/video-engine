import { Config } from "@remotion/cli/config";

Config.setEntryPoint("./src/index.ts");
Config.setVideoImageFormat("png");
Config.setPixelFormat("yuv420p");
Config.setCodec("h264");
Config.setCrf(16);
Config.setOverwriteOutput(true);
// This box has an AMD Radeon 680M iGPU: "vulkan" makes Chrome use it through Mesa RADV (verified 2026-11-22: same pixels
// as swangle, ~4x faster). Fall back to "swangle" (ANGLE + SwiftShader, CPU) if the GPU is unavailable.
Config.setChromiumOpenGlRenderer("vulkan");
