/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** ADR-005 BFF web-session mode (Feature 51 FR-004); only the exact value "true" turns it on. */
  readonly VITE_BFF_WEB_SESSION?: string;
}
