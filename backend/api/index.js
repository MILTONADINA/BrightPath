// Vercel serverless function entry (Vercel requires functions under /api).
//
// Forwards to the NestJS handler COMPILED by `nest build` into dist/ (see the
// project buildCommand). This is deliberate: NestJS dependency injection relies
// on `emitDecoratorMetadata`, which tsc emits but Vercel's esbuild-based bundler
// does NOT. Importing the raw TS would silently drop that metadata and break DI
// at runtime, so we require the tsc-compiled output instead.
//
// eslint-disable-next-line @typescript-eslint/no-require-imports
module.exports = require('../dist/serverless').default;
