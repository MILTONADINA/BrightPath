// Read-only source census; complements the executable denial/transport tests.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { relative, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const source = join(root, 'backend/src');
function sources(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sources(path);
    return entry.name.endsWith('.ts') && !/\.(spec|test|spec-helper)\.ts$/.test(entry.name)
      ? [path] : [];
  });
}
const files = sources(source);
const direct = files.flatMap((path) => readFileSync(path, 'utf8').split('\n').flatMap((line, index) =>
  /\.sendPushNotification\s*\(/.test(line) ? [`${relative(root, path)}:${index + 1}`] : []));
assert.equal(direct.length, 1);
assert.match(direct[0], /^backend\/src\/notifications\/notification-delivery\.service\.ts:/);
console.log(`PUSH CALLERS: 1 of 1 direct production callers gated: ${direct[0]}`);
for (const path of files) {
  for (const [index, line] of readFileSync(path, 'utf8').split('\n').entries()) {
    if (/\.sendNotification\s*\(/.test(line)) {
      console.log(`PRODUCER: ${relative(root, path)}:${index + 1}`);
    }
  }
}
const email = readFileSync(join(source, 'communication/email/email-sender.service.ts'), 'utf8');
assert.match(email, /deliverEmailThroughEffectBoundary\(/);
assert.match(email, /Unscoped email refused: email is initiated only through the effect boundary/);
console.log('EMAIL GAP: different: external email already requires the reserved effect boundary; unscoped production sends refuse');
const delivery = readFileSync(join(source, 'notifications/notification-delivery.service.ts'), 'utf8');
assert.match(delivery, /notification\.channels\.includes\('push'\)\s*\? 'in_app'/);
assert.match(delivery, /notifications\.create\(/);
console.log('IN_APP GAP: different: the in-app notification is a database row, not a credential-enabled external transport');
for (const name of ['notification-push.service.ts', 'notification-delivery.service.ts']) {
  const lines = readFileSync(join(source, 'notifications', name), 'utf8').trimEnd().split('\n').length;
  assert.ok(lines <= 200);
  console.log(`SOURCE CAP: ${name} ${lines}/200 lines`);
}
const helper = readFileSync(join(source, 'notifications/notification-push-admission.helper.ts'), 'utf8');
for (const bound of ['this.channels.admit(', 'requireCommCapability(this.grants,', 'this.providers.assertAdmitted(']) {
  assert.ok(helper.includes(bound));
}
console.log('PUSH AUTHORITIES: existing exact-channel decisions, scoped communication grants and provider release admission are all required');
