import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    container: { center: true, padding: "2rem" },
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "-apple-system", "BlinkMacSystemFont", "SF Pro Text", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: { DEFAULT: "hsl(var(--primary))", foreground: "hsl(var(--primary-foreground))" },
        secondary: { DEFAULT: "hsl(var(--secondary))", foreground: "hsl(var(--secondary-foreground))" },
        destructive: { DEFAULT: "hsl(var(--destructive))", foreground: "hsl(var(--destructive-foreground))" },
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        accent: { DEFAULT: "hsl(var(--accent))", foreground: "hsl(var(--accent-foreground))" },
        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--card-foreground))" },
        popover: { DEFAULT: "hsl(var(--popover))", foreground: "hsl(var(--popover-foreground))" },
        // Paleta estilo Apple: tinta casi negra, grises cálidos, azul de acción y un rojo para lo que pide atención
        tinta: "#1d1d1f",
        gris: { DEFAULT: "#6e6e73", claro: "#86868b", linea: "#d2d2d7", fondo: "#f5f5f7", suave: "#fbfbfd" },
        azul: { DEFAULT: "#0071e3", hover: "#0077ed", texto: "#0066cc" },
        alerta: { DEFAULT: "#ff3b30", texto: "#d70015" },
        ambar: { DEFAULT: "#ff9f0a", texto: "#b25000" },
        verde: { DEFAULT: "#34c759", texto: "#248a3d" },
      },
      borderRadius: { lg: "var(--radius)", md: "calc(var(--radius) - 4px)", sm: "calc(var(--radius) - 6px)", "4xl": "28px" },
      boxShadow: {
        tile: "0 2px 6px rgba(0,0,0,0.02), 0 12px 32px -8px rgba(0,0,0,0.08)",
        flota: "0 4px 12px rgba(0,0,0,0.06), 0 24px 60px -16px rgba(0,0,0,0.18)",
      },
      keyframes: {
        "pulse-ring": { "0%": { transform: "scale(0.8)", opacity: "0.6" }, "100%": { transform: "scale(2.4)", opacity: "0" } },
        shimmer: { "0%": { backgroundPosition: "-200% 0" }, "100%": { backgroundPosition: "200% 0" } },
      },
      animation: {
        "pulse-ring": "pulse-ring 2.2s cubic-bezier(0.2,0.6,0.3,1) infinite",
        shimmer: "shimmer 2.4s linear infinite",
      },
    },
  },
  plugins: [animate],
};
export default config;
