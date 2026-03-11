import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        background: "#050505",
        surface: "#101010",
        elevated: "#161616",
        primary: "#0e9f8a",
        "primary-soft": "rgba(14, 159, 138, 0.18)",
        border: "rgba(255,255,255,0.07)",
        muted: "#8c8c91",
        text: "#ffffff"
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(255,255,255,0.05), 0 18px 60px rgba(0,0,0,0.45)"
      },
      borderRadius: {
        panel: "24px",
        inset: "18px"
      },
      backgroundImage: {
        "panel-gradient": "linear-gradient(135deg, #1d1d22 0%, #111115 100%)"
      },
      fontFamily: {
        sans: ["Avenir Next", "SF Pro Rounded", "Segoe UI", "sans-serif"]
      }
    }
  },
  plugins: []
};

export default config;
