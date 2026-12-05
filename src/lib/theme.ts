import { z } from "zod";

export const themeSchema = z.object({
  palette: z.enum(["cerise", "lavande", "bleu", "sauge", "personnalise"]),
  appearance: z.enum(["clair", "sombre", "automatique"]),
  custom: z.object({
    accent: z.string().regex(/^#[0-9a-f]{6}$/i),
    background: z.string().regex(/^#[0-9a-f]{6}$/i),
  }).default({ accent: "#9c2442", background: "#f8f5ee" }),
});

export type Theme = z.infer<typeof themeSchema>;
export const defaultTheme: Theme = themeSchema.parse({ palette: "cerise", appearance: "clair", custom: { accent: "#9e285a", background: "#fff5f8" } });
export const THEME_STORAGE_KEY = "en-marge-demo-theme-v1";

export const palettes: { id: Exclude<Theme["palette"], "personnalise">; name: string; description: string; colors: [string, string, string] }[] = [
  { id: "cerise", name: "Cerise", description: "Rose porcelaine et framboise", colors: ["#fff5f8", "#9e285a", "#f4d6e4"] },
  { id: "lavande", name: "Lavande", description: "Douce et créative", colors: ["#f8f5fa", "#69438d", "#e7dcf3"] },
  { id: "bleu", name: "Bleu électrique", description: "Vive et lumineuse", colors: ["#f3f6fc", "#254cbc", "#dce7fa"] },
  { id: "sauge", name: "Sauge", description: "Naturelle et apaisante", colors: ["#f3f7f1", "#286247", "#dcece0"] },
];

function mix(from: string, to: string, amount: number): string {
  const channel = (hex: string, index: number) => parseInt(hex.slice(index, index + 2), 16);
  return `#${[1, 3, 5].map((index) =>
    Math.round(channel(from, index) * (1 - amount) + channel(to, index) * amount)
      .toString(16).padStart(2, "0"),
  ).join("")}`;
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((index) => {
    const value = parseInt(hex.slice(index, index + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

export function contrast(first: string, second: string): number {
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

function readable(color: string, backgrounds: string[], toward: "#000000" | "#ffffff"): string {
  for (let amount = 0; amount <= 100; amount++) {
    const candidate = mix(color, toward, amount / 100);
    if (backgrounds.every((background) => contrast(candidate, background) >= 4.5)) return candidate;
  }
  return toward;
}

export function customThemeTokens(theme: Omit<Theme, "appearance"> & { appearance: "clair" | "sombre" }): Record<string, string> {
  const { accent, background } = theme.custom;
  const dark = theme.appearance === "sombre";
  const ink = dark ? "#f5eef1" : "#301a2a";
  const muted = dark ? "#c9bec3" : "#655d61";
  const paper = readable(
    mix(background, dark ? "#000000" : "#ffffff", dark ? 0.8 : 0.7),
    [ink, muted],
    dark ? "#000000" : "#ffffff",
  );
  const surface = dark ? "#272329" : "#ffffff";
  const surfaceWarm = dark ? "#242025" : "#fffcfd";
  const subtle = dark ? "#332d33" : "#f8e9f0";
  const soft = mix(accent, dark ? "#272329" : "#ffffff", dark ? 0.82 : 0.9);
  return {
    "--paper": paper,
    "--cherry": readable(accent, ["#ffffff"], "#000000"),
    "--accent-text": readable(accent, [paper, surface, surfaceWarm, subtle, soft], dark ? "#ffffff" : "#000000"),
    "--accent-soft": soft,
    "--accent-soft-text": ink,
    "--lavender": soft,
    "--notice": soft,
    "--notice-text": ink,
  };
}
