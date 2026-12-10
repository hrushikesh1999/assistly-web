import { Config } from "@remotion/cli/config";
import { resolve } from "node:path";

Config.setCodec("h264");
Config.overrideWebpackConfig((config) => ({
  ...config,
  resolve: {
    ...config.resolve,
    modules: [
      resolve("node_modules"),
      ...(config.resolve?.modules ?? ["node_modules"]),
    ],
  },
}));
