// Test-only, in-memory guard removal. Production files are never rewritten.
// Run from backend with --no-cache and --transform as recorded in the evidence.
const { resolve } = require('node:path');
const { createRequire } = require('node:module');
const backendRequire = createRequire(resolve(__dirname, '../backend/package.json'));
const delegate = backendRequire('ts-jest').default.createTransformer({
  tsconfig: { removeComments: false, importHelpers: true, emitDecoratorMetadata: true },
});
const mutations = {
  'login-floor': [
    'auth/bff-session-lifecycle.helper.ts',
    'await padToLoginFloor(this.#timing, startedAt);',
    'void startedAt;',
  ],
  'login-diagnostic': [
    'auth/bff-session-lifecycle.helper.ts',
    'if (error instanceof UnauthorizedException) throw denied();',
    'if (error instanceof UnauthorizedException) throw error;',
  ],
  'identifier-literal': [
    'common/exact-identifier.helper.ts',
    'equals: escapeLikeLiteral(value)',
    'equals: value',
  ],
  'identifier-ambiguity': [
    'common/exact-identifier.helper.ts',
    'return rows.length === 1 ? rows[0] : null;',
    'return rows.length > 0 ? rows[0] : null;',
  ],
  'recovery-floor': [
    'auth/web-ceremonies/recovery-ceremony.helper.ts',
    'await padToLoginFloor(this.timing, startedAt);',
    'void startedAt;',
  ],
  'recovery-detach': [
    'auth/web-ceremonies/recovery-ceremony.helper.ts',
    "void this.issueAndDeliver(userId, 'PASSWORD_RECOVERY');",
    "await this.issueAndDeliver(userId, 'PASSWORD_RECOVERY');",
  ],
  'invitation-floor': [
    'auth/web-ceremonies/invitation-setup.helper.ts',
    'await padToFloor(startedAt, floorMs, clock);',
    'void startedAt;',
  ],
  'invitation-diagnostic': [
    'auth/web-ceremonies/invitation-setup.helper.ts',
    'return await Promise.reject(ceremonyLinkInvalid());',
    'return await Promise.reject(new Error(reason));',
  ],
};
const selected = process.env.SECURITY_UNIFORM_MUTATION;
if (!Object.hasOwn(mutations, selected))
  throw new Error('Select one known security-uniform mutation');
const [suffix, before, after] = mutations[selected];
module.exports = {
  process(source, filename, options) {
    if (filename.endsWith(suffix)) {
      if (source.split(before).length !== 2)
        throw new Error(`Mutation target is not unique: ${selected}`);
      source = source.replace(before, after);
      console.log(`MUTATION activated ${selected}: ${suffix}`);
    }
    return delegate.process(source, filename, options);
  },
};
