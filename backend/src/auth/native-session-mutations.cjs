// Test-process-only line mutations. Never writes production source or changes a gate.
const fs = require('node:fs');
const { join } = require('node:path');
const mutations = {
  throttle: ['native-session.controller.ts', '@Throttle({ long: { ttl: 60000, limit: 10 } })', ''],
  dto: ['dto/native-session.dto.ts', '@Matches(NATIVE_CAPABILITY_PATTERN)', ''],
  cutoff: ['native-session-cutoff.helper.ts', 'UPDATE public.user_sessions SET is_active = false,\n      ended_at = COALESCE(ended_at, clock_timestamp())', 'UPDATE public.user_sessions SET is_active = true,\n      ended_at = NULL'],
  provider: ['native-session.service.ts', 'await this.online.revoke(accessToken, scope.userId);', 'void accessToken;'],
  capability: ['native-session.service.ts', 'AND capability_hash = ${digest(capability)} FOR UPDATE', 'AND capability_hash = capability_hash FOR UPDATE'],
  replay: ['native-session.service.ts', 'if (row.consumed_at) return ack(row.provider_pending);', 'void row.consumed_at;'],
  refresh: ['session-tracking.helper.ts', 'if (exactIsTerminal) {\n    return true;', 'if (exactIsTerminal) {\n    return false;'],
  cookie: ['native-session-channel-guard.ts', 'if (headers.cookie !== undefined) throw refuse();', 'void headers.cookie;'],
  bearer: ['native-session-channel-guard.ts', 'if (headers.authorization !== undefined) throw nativeRevocationRefused();', 'void headers.authorization;'],
  confusion: ['bff-intake.gate.ts', "throw new ForbiddenException('Ambiguous credentials');", 'return;'],
  conflict: ['native-session.service.ts', 'ON CONFLICT (user_id, session_token) DO NOTHING', ''],
  origin: ['native-provider-revocation-helper.ts', 'this.origin = canonicalProviderOrigin(origin);', 'this.origin = origin;'],
  hashing: ['native-session.service.ts', "createHash('sha256').update(capability).digest('hex')", 'capability'],
};
if (process.env.F10_MUTATION) {
  const mutation = mutations[process.env.F10_MUTATION];
  if (!mutation) throw new Error('Unknown F10 mutation');
  const [file, before, after] = mutation;
  const target = join(__dirname, file);
  const original = fs.readFileSync;
  let applied = false;
  fs.readFileSync = function(path, ...args) {
    const result = original.call(this, path, ...args);
    if (String(path) !== target) return result;
    const text = result.toString();
    if (!text.includes(before) || text.indexOf(before) !== text.lastIndexOf(before)) throw new Error('Mutation target drift');
    applied = true;
    const changed = text.replace(before, after);
    return typeof result === 'string' ? changed : Buffer.from(changed);
  };
  process.on('exit', () => { if (!applied) throw new Error('Mutation was not exercised'); });
}
module.exports = Object.keys(mutations);
