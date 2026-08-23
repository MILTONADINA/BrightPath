/**
 * Accessibility preferences must DO something (INV-TRUTH-003).
 *
 * `useAccessibility` used to toggle `large-text` and `focus-indicators` onto
 * <html> and stop there. Neither class had a rule anywhere in the portal —
 * grep over `src`, `index.html` and `public` found the class names only in the
 * toggles themselves — so "Large Text" ("Increase font size throughout the
 * app") and "Focus Indicators" ("Show visible focus outlines when navigating")
 * persisted to localStorage AND to the backend while changing nothing on
 * screen. Their siblings `high-contrast` and `reduced-motion` DO have rules in
 * `index.css`, which is why the gap survived review.
 *
 * The rules live here rather than in `index.css` so the effect ships with the
 * hook that claims it — the pairing is what the invariant is about — and so a
 * test can assert the applied effect rather than the class name.
 */

export const ACCESSIBILITY_STYLE_ELEMENT_ID = 'bp-accessibility-preferences';

/**
 * 112.5% of the 16px root = 18px. Every rem-based size in the portal (MUI
 * typography and the index.css scale are both rem) scales with it, which is
 * exactly what "increase font size throughout the app" promises.
 */
export const LARGE_TEXT_ROOT_FONT_SIZE = '112.5%';

/** Rules for the classes this module owns. Kept in one string so install is atomic. */
export const ACCESSIBILITY_PREFERENCE_CSS = `
:root.large-text {
  font-size: ${LARGE_TEXT_ROOT_FONT_SIZE};
}

:root.focus-indicators *:focus-visible {
  outline: 3px solid hsl(var(--ring, 221 72% 40%));
  outline-offset: 2px;
}

/* Browsers that do not implement :focus-visible still get a visible ring. */
:root.focus-indicators *:focus {
  outline-color: hsl(var(--ring, 221 72% 40%));
}
`;

export interface AppliedAccessibilityPreferences {
  high_contrast: boolean;
  large_text: boolean;
  focus_indicators: boolean;
  reduce_motion: boolean;
}

/**
 * Install (once) the stylesheet that gives the preference classes their effect.
 * Idempotent: re-running replaces nothing and never appends a second element.
 */
export function ensureAccessibilityStyles(doc: Document): void {
  if (doc.getElementById(ACCESSIBILITY_STYLE_ELEMENT_ID)) return;
  const style = doc.createElement('style');
  style.id = ACCESSIBILITY_STYLE_ELEMENT_ID;
  style.textContent = ACCESSIBILITY_PREFERENCE_CSS;
  (doc.head ?? doc.documentElement).appendChild(style);
}

/**
 * Apply the preferences to the document: install the rules, then toggle the
 * classes those rules key off.
 */
export function applyAccessibilityPreferences(
  preferences: AppliedAccessibilityPreferences,
  doc: Document,
): void {
  ensureAccessibilityStyles(doc);
  const root = doc.documentElement;
  root.classList.toggle('high-contrast', preferences.high_contrast);
  root.classList.toggle('large-text', preferences.large_text);
  root.classList.toggle('focus-indicators', preferences.focus_indicators);
  root.classList.toggle('reduced-motion', preferences.reduce_motion);
}
