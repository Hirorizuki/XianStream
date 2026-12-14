import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        yume: {
          bg: "#09090F",
          surface: "#12121B",
          elevated: "#191926",
          border: "#232334",
          primary: "#9B5CFF",
          "primary-hover": "#8642F5",
          secondary: "#5865F2",
          text: "#FFFFFF",
          muted: "#9292A5",
        },
      },
      fontFamily: {
        sans: ["var(--font-plus-jakarta)", "system-ui", "sans-serif"],
        display: ["var(--font-outfit)", "system-ui", "sans-serif"],
      },
      backgroundImage: {
        "yume-gradient": "linear-gradient(135deg, #9B5CFF 0%, #5865F2 100%)",
        "hero-fade-bottom":
          "linear-gradient(to top, #09090F 5%, rgba(9, 9, 15, 0.75) 45%, rgba(9, 9, 15, 0.15) 100%)",
        "hero-fade-left":
          "linear-gradient(to right, #09090F 10%, rgba(9, 9, 15, 0.6) 50%, transparent 100%)",
      },
      keyframes: {
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
        orbitSlow: {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        orbitReverse: {
          "0%": { transform: "rotate(360deg)" },
          "100%": { transform: "rotate(0deg)" },
        },
        pulseGlow: {
          "0%, 100%": { opacity: "0.65", transform: "scale(0.98)" },
          "50%": { opacity: "1", transform: "scale(1.03)" },
        },
      },
      animation: {
        shimmer: "shimmer 1.6s infinite",
        "orbit-slow": "orbitSlow 4s linear infinite",
        "orbit-reverse": "orbitReverse 6s linear infinite",
        "pulse-glow": "pulseGlow 2.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;