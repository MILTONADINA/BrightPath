import { describe, it, expect } from "vitest";
import { createAppTheme } from "@/theme/muiTheme";

/**
 * RTL theme direction regression (audit F-029).
 *
 * Previously `createAppTheme` froze `direction` at module-eval time from
 * document.dir, so the Arabic UI rendered with theme.direction === 'ltr'.
 * The factory now accepts an explicit direction derived from the active i18n
 * language (DirectionProvider passes 'rtl' for 'ar').
 */
describe("theme direction (F-029)", () => {
  it("builds an LTR theme by default", () => {
    expect(createAppTheme("light").direction).toBe("ltr");
  });

  it("builds an RTL theme when direction='rtl' is passed (Arabic)", () => {
    const theme = createAppTheme("light", undefined, "rtl");
    expect(theme.direction).toBe("rtl");
  });

  it("respects direction independently of document.dir (no longer frozen)", () => {
    // Even if the document is LTR, an explicit rtl request wins.
    document.documentElement.dir = "ltr";
    expect(createAppTheme("light", undefined, "rtl").direction).toBe("rtl");
  });
});
