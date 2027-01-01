import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

export default {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        chart: {
          "1": "hsl(var(--chart-1))",
          "2": "hsl(var(--chart-2))",
          "3": "hsl(var(--chart-3))",
          "4": "hsl(var(--chart-4))",
          "5": "hsl(var(--chart-5))",
        },
        editorial: {
          bg: "#FAF8F5",
          surface: "#FFFFFF",
          surfaceLow: "#F5F1EC",
          surfaceMid: "#EFEAE3",
          surfaceHigh: "#E8E1D8",
          ink: "#251916",
          inkMuted: "#58413C",
          border: "#DDD4CB",
          primary: "#A6331B",
          primaryHover: "#C84B31",
          secondaryBg: "#FFDAD3",
          secondaryInk: "#6F362A",
          tertiaryBg: "#DDF4FF",
          tertiaryInk: "#003544",
          success: "#166534",
          darkBg: "#1C110E",
          darkSurface: "#291D1A",
          darkSurfaceLowest: "#160B09",
          darkSurfaceLow: "#251916",
          darkSurfaceHigh: "#342724",
          darkInk: "#F5DDD9",
          darkInkMuted: "#E0BFB9",
          darkBorder: "#58413C",
          darkPrimary: "#FFB4A4",
          darkPrimaryInk: "#640D00",
          darkSecondaryBg: "#72392C",
          darkSecondaryInk: "#FFDAD3",
          darkTertiaryBg: "#004D61",
          darkTertiaryInk: "#DDF4FF",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "var(--font-noto)", "var(--font-noto-jp)", "ui-sans-serif", "system-ui"],
        jp: ["var(--font-noto-jp)", "var(--font-noto)", "ui-sans-serif", "system-ui"],
        editorial: ["var(--font-serif-kr)", "var(--font-noto-jp)", "Georgia", "serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
    },
  },
  plugins: [tailwindcssAnimate],
} satisfies Config;
