import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.sculptscan.app",
  appName: "SculptScan",
  webDir: "dist",
  android: {
    adjustMarginsForEdgeToEdge: "force",
    backgroundColor: "#000000",
  },
  plugins: {
    StatusBar: {
      style: "DARK",
      backgroundColor: "#000000",
    },
  },
};

export default config;
