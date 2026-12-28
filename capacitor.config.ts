import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.sculptscan.app",
  appName: "AuraMeal",
  webDir: "dist",
  android: {
    adjustMarginsForEdgeToEdge: "force",
    backgroundColor: "#FAF4EE",
  },
  plugins: {
    StatusBar: {
      style: "LIGHT",
      backgroundColor: "#FAF4EE",
    },
  },
};

export default config;
