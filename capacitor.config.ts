import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.sculptscan.app",
  appName: "AuraMeal",
  webDir: "dist",
  android: {
    adjustMarginsForEdgeToEdge: "force",
    backgroundColor: "#F6F3EE",
  },
  plugins: {
    StatusBar: {
      style: "LIGHT",
      backgroundColor: "#F6F3EE",
    },
    LocalNotifications: {
      smallIcon: "ic_stat_aurameal",
      iconColor: "#D95D39",
    },
  },
};

export default config;
