import { describe, expect, it } from "vitest";
import { contrast, customThemeTokens, themeSchema } from "./theme";

describe("thèmes personnalisés", () => {
  it("conserve les préférences enregistrées avant l’ajout des couleurs libres", () => {
    const theme = themeSchema.parse({ palette: "lavande", appearance: "sombre" });
    expect(theme.palette).toBe("lavande");
    expect(theme.appearance).toBe("sombre");
    expect(theme.custom.accent).toBe("#9c2442");
  });

  it.each(["clair", "sombre"] as const)("garde du contraste en mode %s pour les couleurs extrêmes", (appearance) => {
    for (const accent of ["#000000", "#ffffff", "#ffff00", "#0000ff", "#ff00ff"]) {
      for (const background of ["#000000", "#ffffff", "#ff0000"]) {
        const theme = themeSchema.parse({ palette: "personnalise", appearance, custom: { accent, background } });
        const tokens = customThemeTokens({ ...theme, appearance });
        expect(contrast(tokens["--cherry"], "#ffffff")).toBeGreaterThanOrEqual(4.5);
        expect(contrast(tokens["--accent-text"], tokens["--paper"])).toBeGreaterThanOrEqual(4.5);
        expect(contrast(tokens["--accent-soft-text"], tokens["--accent-soft"])).toBeGreaterThanOrEqual(4.5);
        const muted = appearance === "sombre" ? "#c9bec3" : "#655d61";
        expect(contrast(muted, tokens["--paper"])).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("refuse les couleurs mal formées", () => {
    expect(themeSchema.safeParse({ palette: "personnalise", appearance: "clair", custom: { accent: "red", background: "#ffffff" } }).success).toBe(false);
  });
});
