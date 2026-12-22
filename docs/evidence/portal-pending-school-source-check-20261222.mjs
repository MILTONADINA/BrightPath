import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

// Source-bound evidence only. No server, provider, database, or release admission is exercised.
const source = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const adr = source('docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md');
assert(adr.includes('subject reference, the CSRF token and the outcome; it carries no tenant, school'));
console.log('SIGNAL_SOURCE ADR-007:772-776 forbids tenant/school response content; authorized fallback selected');

const compatibility = source('apps/portal/src/lib/api/auth/web-session-core.ts');
const pageTransport = source('apps/portal/src/lib/auth/usernameAuth.ts');
const page = source('apps/portal/src/pages/Auth.tsx');
assert(compatibility.includes("result.ok && result.principal === null) throw new WebSessionError('not-enabled', 200)"));
assert(pageTransport.includes('return { success: false, error: GENERIC_LOGIN_FAILURE };'));
assert(page.includes('setLoginError(preAuthFailureMessage(result.error))'));
console.log('CURRENT_PORTAL_SOURCE status release refusal becomes not-enabled at web-session-core.ts:52, generic failure at usernameAuth.ts:207 and Auth.tsx:91-98');

const provisioning = source('backend/src/domain-persistence/tenant-provisioning-aggregate.helper.ts');
assert(provisioning.includes("status: 'pending',\n      subscription_status: 'pending'"));
const entitlement = source('backend/src/tenancy-lifecycle/subscription-entitlement.helper.ts');
const tree = ts.createSourceFile('entitlement.ts', entitlement, ts.ScriptTarget.Latest, true);
const updates = [];
function visit(node) {
  if (ts.isCallExpression(node) && node.expression.getText(tree) === 'tx.tenants.update') updates.push(node);
  ts.forEachChild(node, visit);
}
visit(tree);
assert.equal(updates.length, 1);
const argument = updates[0].arguments[0];
assert(ts.isObjectLiteralExpression(argument));
const data = argument.properties.find((item) => ts.isPropertyAssignment(item) && item.name.getText(tree) === 'data');
assert(data && ts.isPropertyAssignment(data) && ts.isObjectLiteralExpression(data.initializer));
assert.deepEqual(data.initializer.properties.map((item) => item.name.getText(tree)), ['subscription_status']);
const update = data.initializer.properties[0];
assert(ts.isPropertyAssignment(update) && ts.isStringLiteral(update.initializer));
const row = { status: 'pending', subscription_status: update.initializer.text };
const snapshot = source('backend/src/auth-ceremonies/authorization-snapshot.service.ts');
const snapshotTree = ts.createSourceFile('snapshot.ts', snapshot, ts.ScriptTarget.Latest, true);
const declarations = snapshotTree.statements.filter((node) =>
  (ts.isFunctionDeclaration(node) && node.name?.text === 'tenantStateFromRow') ||
  (ts.isVariableStatement(node) && node.declarationList.declarations.some((item) =>
    ['ACTIVE_TENANT_STATUSES', 'ACTIVE_SUBSCRIPTIONS'].includes(item.name.getText(snapshotTree))))
).map((node) => node.getText(snapshotTree)).join('\n');
const js = ts.transpileModule(`${declarations}\nexports.check = tenantStateFromRow;`, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const box = { exports: {} };
runInNewContext(js, box);
const result = box.exports.check(row);
assert.equal(result.active, false);
assert.equal(result.subscriptionActive, true);
console.log('ACTIVATION_SOURCE provisioned_status=pending activation_tenant_update=subscription_status_only snapshot_active_after_source_update=false');
console.log('OUT-OF-LANE: backend/src/tenancy-lifecycle/subscription-entitlement.helper.ts:100-103 does not transition tenants.status; operator activation ownership must resolve this separately');
