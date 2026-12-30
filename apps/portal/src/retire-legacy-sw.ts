/**
 * Start-up side effect that retires the removed legacy `/service-worker.js`
 * (INV-SEC-047). main.tsx imports this module FIRST. ES module imports are
 * evaluated in order, so it runs before `./App.tsx`, `./index.css` and the rest
 * of main.tsx's import graph: a throw or top-level await in that graph cannot
 * stop the unregister-then-purge from starting. This module imports only
 * `./lib/legacy-sw-cache-purge` and `./lib/offline/portal-offline-custody`;
 * the second imports only the first, which has no imports of its own.
 */
import { retireLegacyServiceWorker } from "./lib/legacy-sw-cache-purge";
import { enforcePwaModeOff } from "./lib/offline/portal-offline-custody";

// Feature 27 FR-011: alongside the legacy retirement, PWA mode off removes every
// other worker, every Cache Storage entry and every unapproved custody draft;
// main.tsx deletes the IndexedDB databases (offline-purge.ts).
void retireLegacyServiceWorker();
void enforcePwaModeOff();
