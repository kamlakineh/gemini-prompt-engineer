import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class", // <--- THIS IS REQUIRED FOR DARK MODE
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [require("@tailwindcss/typography")], // Ensure you have this plugin installed
};
export default config;
