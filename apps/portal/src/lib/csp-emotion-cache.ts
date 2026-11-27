import createCache, { type EmotionCache, type Options } from '@emotion/cache';

/**
 * Feature 79 FR-009 / INV-SEC-002: an Emotion cache that works under a portal
 * CSP whose `style-src` carries no `'unsafe-inline'`.
 *
 * Why hashes rather than a nonce. The portal is a static Vite build served by
 * Vercel with no SSR and no middleware, so no layer can mint a per-request
 * nonce and stamp it into both the CSP header and the HTML. A nonce fixed at
 * build time would be public and would admit any injected `<style>`, so it is
 * not a nonce. Instead:
 *
 *  1. The cache always runs in "speedy" mode. Emotion then creates each
 *     `<style data-emotion>` container with an EMPTY text node and adds every
 *     rule through `CSSStyleSheet.insertRule` (CSSOM). CSP does not govern
 *     CSSOM rule insertion. It governs only the element's text content.
 *  2. The empty container's text content hashes to the SHA-256 of the empty
 *     string, so `style-src 'self' 'sha256-47DEQ…FU='` admits it and still
 *     refuses any injected `<style>` that has content.
 *  3. React applies `style={…}` props through CSSOM (`element.style`), which CSP
 *     also leaves alone. A parsed `style="…"` attribute stays refused.
 *
 * If a per-request layer is added later (an edge function that rewrites the
 * HTML), it can pass its nonce through `nonce` with no other change here.
 */

/** CSP source admitting Emotion's empty `<style>` containers (SHA-256 of ""). */
export const EMPTY_STYLE_ELEMENT_HASH_SOURCE =
  "'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='";

export interface CspEmotionCacheOptions {
  /** Emotion cache key (lower-case letters and hyphens, unique per document). */
  key: string;
  /** Stylis plugins; omitted means Emotion's default vendor prefixer. */
  stylisPlugins?: Options['stylisPlugins'];
  /**
   * A per-request CSP nonce. Leave it unset on the static deployment. A
   * build-time constant here is a defect, because it would admit any injected
   * `<style>`.
   */
  nonce?: string;
  /** Where the containers are inserted; defaults to `document.head`. */
  container?: Options['container'];
}

const CACHE_KEY = /^[a-z-]+$/;

/** Create a CSP-compatible Emotion cache (speedy, empty containers, optional nonce). */
export function createCspEmotionCache(options: CspEmotionCacheOptions): EmotionCache {
  if (!CACHE_KEY.test(options.key)) {
    throw new Error(`csp-emotion-cache: invalid cache key "${options.key}"`);
  }
  if (options.nonce !== undefined && options.nonce.trim() === '') {
    throw new Error('csp-emotion-cache: an empty nonce is not a nonce');
  }
  return createCache({
    key: options.key,
    // Always speedy, never only in production: a non-speedy sheet appends
    // each rule as a text node, which a hash-only `style-src` refuses.
    speedy: true,
    ...(options.stylisPlugins ? { stylisPlugins: options.stylisPlugins } : {}),
    ...(options.nonce ? { nonce: options.nonce } : {}),
    ...(options.container ? { container: options.container } : {}),
  });
}

/**
 * The application-level cache, used above every route, including the public
 * `/` page that renders outside `DirectionProvider`. `DirectionProvider`
 * supplies its own LTR/RTL caches beneath it. Those must also come from
 * `createCspEmotionCache`.
 */
export const cspEmotionCache: EmotionCache = createCspEmotionCache({ key: 'bp' });
