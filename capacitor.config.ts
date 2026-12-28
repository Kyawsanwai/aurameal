import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.sculptscan.app",
  appName: "SculptScan",
  webDir: "dist",
  android: {
    adjustMarginsForEdgeToEdge: "force",
    backgroundColor: "#090A0F",
  },
  plugins: {
    StatusBar: {
      style: "DARK",
      backgroundColor: "#090A0F",
    },
  },
};

export default config;
