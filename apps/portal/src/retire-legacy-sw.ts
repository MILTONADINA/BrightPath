/**
 * Start-up side effect that retires the removed legacy `/service-worker.js`
 * (INV-SEC-047). main.tsx imports this module FIRST. ES module imports are
 * evaluated in order, so it runs before `./App.tsx`, `./index.css` and the rest
 * of main.tsx's import graph: a throw or top-level await in that graph cannot
 * stop the unregister-then-purge from starting. This module imports only
 * `./lib/legacy-sw-cache-purge`, which has no imports of its own.
 */
import { retireLegacyServiceWorker } from "./lib/legacy-sw-cache-purge";

void retireLegacyServiceWorker();
