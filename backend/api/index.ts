// Vercel serverless function entry (Vercel requires functions under /api).
// All logic lives in src/serverless.ts so it is type-checked, lintable, and
// testable alongside the rest of the backend. This file is a thin re-export.
export { default } from '../src/serverless';
