// Works on the repository that holds this file; needs a clean tree. For each behaviour: remove it in one
// source file, type-check the mutant, run its mapped test (must fail), restore the
// exact bytes, run again (must pass), and require an empty `git status --porcelain`.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

process.chdir(resolve(import.meta.dirname, '../..'));
const require = createRequire(resolve('backend/package.json'));
const ts = require('typescript');
const out = mkdtempSync(join(tmpdir(), 'sync-r3-mutations-'));

const DIR = 'record-boundaries/report-cards/';
const G = `${DIR}report-card-delivery-governance.helper.ts`;
const P = `${DIR}report-card-delivery-policy.helper.ts`;
const W = `${DIR}report-card-delivery-write.helper.ts`;
const SV = `${DIR}report-card-delivery-lifecycle.service.ts`;
const OF = 'offline/offline-boundaries.helper.ts';
const SR = 'sync/sync-retained-report.service.ts';
const RD = `${DIR}report-card-delivery-read.service.ts`;
const DH = `${DIR}report-card-delivery-draft.helper.ts`;
const OFC = 'offline/offline-boundaries.controller.ts';
const HTTP = `${DIR}report-card-delivery.controller.FR-046.spec.ts`;
const SIGNED = 'sync/sync-signed-address.FR-031.spec.ts';
const ROUTES = 'sync/custody-creation-routes.FR-030.spec.ts';
const LIFE =`${DIR}report-card-delivery-lifecycle.spec.ts`;
const ISO = `${DIR}report-card-delivery-isolation.spec.ts`;
const REF = `${DIR}report-card-delivery-refusals.spec.ts`;

/** [criterion, what is removed, file, find, replace, spec, failing test must contain] */
const M = [
  ['C1', 'J166 counsel refusal reason', OF, "operation: 'offline.boundary.publish',\n        reason: 'COUNSEL_POLICY_REQUIRED',", "operation: 'offline.boundary.publish',\n        reason: 'NONE',", 'offline/custody-creation-unavailable.spec.ts', 'A5 refuses new custody'],
  ['C2', 'J203 counsel refusal reason', SR, "reason: 'COUNSEL_POLICY_REQUIRED',", "reason: 'NONE',", 'sync/custody-creation-unavailable.spec.ts', 'A5 refuses new custody'],
  ['C3', 'release gate on publish', SV, "isReportCardDeliveryLifecycleAdmitted(),\n      'report-card.delivery.policy.publish',\n    );\n    await", "true,\n      'report-card.delivery.policy.publish',\n    );\n    await", LIFE, 'A6 refuses both'],
  ['C3', 'release gate on observation', SV, "isReportCardDeliveryLifecycleAdmitted(),\n      'report-card.delivery.observation.record',\n    );\n    await", "true,\n      'report-card.delivery.observation.record',\n    );\n    await", LIFE, 'A6 refuses both'],
  ['C26', 'route gate: save draft', SV, "isReportCardDeliveryLifecycleAdmitted(),\n      'report-card.delivery.policy.draft',", "true,\n      'report-card.delivery.policy.draft',", HTTP, 'post /report-cards/deliveries/policy-drafts refuses'],
  ['C26', 'route gate: publish draft', SV, "isReportCardDeliveryLifecycleAdmitted(),\n      'report-card.delivery.policy.publish',\n    );\n    assertDeliveryScope", "true,\n      'report-card.delivery.policy.publish',\n    );\n    assertDeliveryScope", HTTP, 'post /report-cards/deliveries/policy-versions refuses'],
  ['C26', 'route gate: observe', SV, "isReportCardDeliveryLifecycleAdmitted(),\n      'report-card.delivery.observation.record',\n    );\n    assertDeliveryScope", "true,\n      'report-card.delivery.observation.record',\n    );\n    assertDeliveryScope", HTTP, 'post /report-cards/deliveries/observations refuses'],
  ['C26', 'route gate: lists', RD, 'isReportCardDeliveryLifecycleAdmitted(),', 'true,', HTTP, 'get /report-cards/deliveries/policy-versions'],
  ['C27', 'preparer comes from the stored draft', DH, 'subjectId: draft.prepared_by,', 'subjectId: input.draftId,', HTTP, 'saves a draft'],
  ['C27', 'draft lookup is scoped', DH, 'where: { ...deliveryScope(actor), id: input.draftId },', 'where: { id: input.draftId },', HTTP, 'cannot publish another'],
  ['C27', 'another preparer cannot reuse the intent', DH, 'if (prior.prepared_by !== actor.personId)', "if (prior.prepared_by === '')", HTTP, 'take over'],
  ['C28', 'observation subject is the stored issuer', SV, 'subjectId: issue.issued_by }', 'subjectId: input.intentId }', HTTP, 'stored issuer'],
  ['C29', 'page size at most 100', `${DIR}dto/report-card-delivery.dto.ts`, '@Max(100)\n  page_size', 'page_size', HTTP, 'at most 100'],
  ['C29', 'lists check the school scope', RD, 'assertDeliveryScope(actor);\n  }', 'void assertDeliveryScope;\n    void actor;\n  }', HTTP, 'outside the caller scope'],
  ['C29', 'list of an unknown issue is not found', RD, 'if (!issue) throw recordNotFound();\n    const where = { ...scope, issue_id: issue.id };', 'void recordNotFound;\n    const where = { ...scope, issue_id: issue?.id ?? issueId };', HTTP, 'unknown issue'],
  ['C30', 'typed intake refuses a signed address', 'sync/typed-operation-intake.helper.ts', "if (containsSignedAddress(record.payload)) out.push('CREDENTIAL_IN_PAYLOAD');", 'void containsSignedAddress;', SIGNED, 'typed intake refuses'],
  ['C30', 'queued operation refuses a signed address', 'sync/sync-operation-validate.helper.ts', 'if (containsSignedAddress(dto.payload)) {', 'if (containsSignedAddress(undefined)) {', SIGNED, 'refused before any read or write'],
  ['C30', 'signature query parameters are recognised', 'sync/sync-signed-address.helper.ts', ' || CREDENTIAL_QUERY.test(value)', '', SIGNED, 'x-goog-signature'],
  ['C30', 'signed object paths are recognised', 'sync/sync-signed-address.helper.ts', 'SIGNED_OBJECT_PATH.test(value) || ', '', SIGNED, '/storage/v1/object/sign'],
  ['C31', 'boundary publication route', OFC, "@Post()\n  @Roles", '@Roles', ROUTES, 'POST /offline/boundaries'],
  ['C31', 'retained report creation route', 'sync/sync-retained-report.controller.ts', '@Post()\n  ', '', ROUTES, 'POST /sync/retained-reports'],
  ['C4', 'actor identity and school scope guard', G, '!actor.tenantId ||\n    !actor.organizationId ||\n    !actor.personId ||\n    !scopeCoversOrganization(actor.scope, actor.organizationId)\n  )', 'actor.scope === undefined\n  )', LIFE, 'A2 default grant'],
  ['C5', 'reason, evidence and provenance guard', G, '!evidence.reason.trim() ||\n    !evidence.evidence.trim() ||\n    !evidence.provenance.trim()', 'evidence.reason === undefined', LIFE, 'A2 default grant'],
  ['C5', 'actor differs from evidence subject', G, 'if (!evidence.subjectId || actor.personId === evidence.subjectId) {', 'if (evidence.subjectId === undefined) {', LIFE, 'A2 default grant'],
  ['C6', 'named approver check', G, '!(await approvers.isNamedApprover(', '!(true || await approvers.isNamedApprover(', LIFE, 'A2 default grant'],
  ['C6', 'approval call on publish', SV, 'await authorizeDeliveryDecision(actor, input, this.approvers);\n    return', 'return', REF, 'policy publication refuses before any transaction'],
  ['C6', 'approval call on observation', SV, 'await authorizeDeliveryDecision(actor, input, this.approvers);\n    validate', 'validate', REF, 'delivery observation refuses before any transaction'],
  ['C7', 'policy validation call', P, 'validateDeliveryPolicy(input, now);', 'void validateDeliveryPolicy;', REF, 'publication without a channel'],
  ['C7', 'no default channels', G, 'input.channels.length === 0 ||', '', LIFE, 'A1 rejects missing channels'],
  ['C7', 'window starts in the future', G, 'input.effectiveFrom < now ||', '', LIFE, 'A1 rejects missing channels'],
  ['C8', 'expected base version and later window', P, '(latest?.version_no ?? 0) !== input.baseVersion ||\n    (latest && input.effectiveFrom <= latest.effective_from)', 'input.baseVersion < 0', LIFE, 'A4 replays the exact policy intent'],
  ['C8', 'later window than the previous version', P, '||\n    (latest && input.effectiveFrom <= latest.effective_from)', '', LIFE, 'A4 replays the exact policy intent'],
  ['C9', 'no effective version refuses', P, "if (!row || (row.effective_to && row.effective_to <= now)) {\n    deliveryRefusal(\n      'REPORT_CARD.DELIVERY.POLICY_NOT_AVAILABLE',\n      'Not available until the institution publishes an effective delivery policy.',\n    );\n  }\n  return row;", 'return row!;', LIFE, 'A1 has no implicit policy'],
  ['C9', 'expired version never applies', P, '|| (row.effective_to && row.effective_to <= now)', '', LIFE, 'A1 has no implicit policy'],
  ['C10', 'current published issue only', W, "issue.publication_state !== 'PUBLISHED' ||", '', REF, 'a withdrawn issue'],
  ['C10', 'superseded issue refused', W, 'where: { ...scope, supersedes_id: issue.id },', "where: { ...scope, supersedes_id: '' },", REF, 'replaced by a newer one'],
  ['C11', 'guardian of this learner', W, 'student_id: issue.student_id,\n      guardian_id', 'guardian_id', REF, 'of another learner'],
  ['C11', 'the guardian named', W, 'guardian_id: input.recipientGuardianId,\n      guardians', 'guardians', REF, 'other than the one named'],
  ['C11', 'guardian has a user account', W, 'tenant_id: actor.tenantId, user_id: { not: null }', 'tenant_id: actor.tenantId', REF, 'with no user account'],
  ['C11', 'published relationship', W, 'if (!policy.recipient_relationships.includes(link.relationship))\n    throw recordNotFound();', '', LIFE, 'A1 recipient authority'],
  ['C11', 'published channel', W, 'if (!policy.channels.includes(input.channel)) {', 'if (input.channel === undefined) {', LIFE, 'unapproved channel'],
  ['C12', 'manual observation never claims SENT', G, "if (!['PENDING', 'FAILED'].includes(input.state)) {", 'if (input.state === undefined) {', LIFE, 'unknown/pending'],
  ['C12', 'observation validation call in the service', SV, 'validateDeliveryObservation(input);', 'void validateDeliveryObservation;', REF, 'provider-confirmed state'],
  ['C12', 'pending is recorded as unknown', W, "input.state === 'PENDING' ? 'UNKNOWN' : 'RECORDED_FAILURE'", "'RECORDED_FAILURE'", LIFE, 'unknown/pending'],
  ['C13', 'issuer and recipient cannot record', W, 'actor.personId === issue.issued_by ||\n    actor.personId === link.guardians.user_id', "actor.personId === ''", LIFE, 'denies missing/foreign issue'],
  ['C14', 'correction link is recorded', W, 'supersedes_id: input.supersedesId,\n      observation', 'observation', LIFE, 'A3 corrects'],
  ['C14', 'only the latest observation is superseded', W, 'if (successor)', 'if (successor === undefined)', LIFE, 'A3 corrects'],
  ['C14', 'same recipient', W, "!evidence ||\n      auditString(evidence.changes, 'recipient_guardian_id') !==\n        input.recipientGuardianId", '!evidence', LIFE, 'A3 corrects'],
  ['C14', 'same issue', W, 'issue_id: issue.id,\n        channel', 'channel', REF, 'of another issue'],
  ['C14', 'same channel', W, 'channel: input.channel,\n      },\n      select', '},\n      select', REF, 'of another channel'],
  ['C15', 'observation replay returns the stored record', W, 'return prior;\n  }', '}', REF, 'exact repeat of an observation'],
  ['C15', 'publication replay returns the stored version', P, 'return prior;', '', REF, 'exact repeat of a publication'],
  ['C16', 'changed observation request refused', W, "assertSameRecordIntent(\n      audit ? auditString(audit.changes, 'request_digest') : null,\n      digest,\n    );", 'void assertSameRecordIntent;\n    void digest;', REF, 'different request under the same intent'],
  ['C16', 'changed publication request refused', P, 'assertSameRecordIntent(prior.intent_digest, digest);', 'void assertSameRecordIntent;', LIFE, 'A4 replays the exact policy intent'],
  ['C16', 'another actor cannot replay an observation', W, 'if (audit?.user_id !== actor.personId)', 'if (audit === null)', LIFE, 'A4 replays pinned observation'],
  ['C16', 'another actor cannot replay a publication', P, 'if (prior.published_by !== actor.personId)', "if (prior.published_by === '')", LIFE, 'A4 replays the exact policy intent'],
  ['C17', 'replay needs current recipient authority', W, "auditString(audit.changes, 'recipient_relationship') !== link.relationship", 'link === undefined', LIFE, 'A4 replays pinned observation'],
  ['C18', 'serializable transaction', SV, '$transaction(work, SERIALIZABLE)', '$transaction(work, { isolationLevel: SERIALIZABLE.isolationLevel && undefined })', LIFE, 'serializable transaction'],
  ['C18', 'audit fact for an observation', W, 'await writeRecordAudit(tx, {', 'void writeRecordAudit;\n  Object.is(tx, {', REF, 'exact repeat of an observation'],
  ['C18', 'audit fact for a publication', P, 'await writeRecordAudit(tx, {', 'void writeRecordAudit;\n  Object.is(tx, {', LIFE, 'A1 publishes an immutable'],
  ['C19', 'duplicate-key race answers retry', SV, 'if (isUniqueViolation(error)) {', 'if (isUniqueViolation(null)) {', LIFE, 'serializable transaction'],
  ['C19', 'serialization race answers retry', SV, "error.code === 'P2034'", "error.code === 'none'", LIFE, 'serializable transaction'],
  ['C20', 'pending migration on publish', SV, 'return withRecordSchema(MIGRATION, () =>\n      this.transaction((tx) => publishDeliveryPolicy(tx, actor, input, now)),\n    );', 'void withRecordSchema;\n    void MIGRATION;\n    return this.transaction((tx) => publishDeliveryPolicy(tx, actor, input, now));', REF, 'pending migration on publish'],
  ['C20', 'pending migration on observation', SV, 'return withRecordSchema(MIGRATION, () =>\n      this.transaction((tx) => writeDeliveryObservation(tx, actor, input, now)),\n    );', 'return this.transaction((tx) => writeDeliveryObservation(tx, actor, input, now));', REF, 'pending migration on recordObservation'],
  ['C12', 'a failed channel needs a failure code', G, "!/^[a-z][a-z0-9_]{0,39}$/.test(input.channel) ||\n    (input.state === 'FAILED'\n      ? !input.failureCode || !/^[A-Z0-9_.]{1,80}$/.test(input.failureCode)\n      : input.failureCode !== null)", 'input.channel === undefined', LIFE, 'unknown/pending'],
  ['C20', 'server observation time required', SV, 'if (!Number.isFinite(now.getTime()))', 'if (now === undefined)', LIFE, 'serializable transaction'],
  ['C25', 'the failed state is what is stored', W, 'state: input.state,', "state: 'PENDING',", LIFE, 'FR-031 persists failure'],
  ['C25', 'the failure code is what is stored', W, 'failure_code: input.failureCode,', 'failure_code: null,', LIFE, 'FR-031 persists failure'],
  // One predicate at a time: an undefined filter is type-valid and Prisma ignores it.
  ['C21', 'tenant predicate alone', W, 'where: { ...scope, id: input.issueId },', 'where: { ...scope, tenant_id: undefined, id: input.issueId },', ISO, 'another tenant issue lookup'],
  ['C21', 'school predicate alone', W, 'where: { ...scope, id: input.issueId },', 'where: { ...scope, organization_id: undefined, id: input.issueId },', ISO, 'a sibling school issue lookup'],
  ['C22', 'issue lookup scope', W, 'where: { ...scope, id: input.issueId },', 'where: { id: input.issueId },', ISO, 'issue lookup'],
  ['C22', 'delivery replay lookup scope', W, 'where: { ...scope, id: input.intentId },', 'where: { id: input.intentId },', ISO, 'delivery replay lookup'],
  ['C22', 'newer-issue lookup scope', W, 'where: { ...scope, supersedes_id: issue.id },', 'where: { supersedes_id: issue.id },', ISO, 'newer-issue lookup'],
  ['C22', 'previous delivery lookup scope', W, '...scope,\n        id: input.supersedesId,', 'id: input.supersedesId,', ISO, 'previous delivery lookup'],
  ['C22', 'evidence audit lookup scope', W, 'tenant_id: actor.tenantId,\n      school_id: actor.organizationId,\n      resource_id: id,', 'resource_id: id,', ISO, 'evidence lookup'],
  ['C22', 'successor audit lookup scope', W, 'tenant_id: actor.tenantId,\n        school_id: actor.organizationId,\n        resource_type: RESOURCE,', 'resource_type: RESOURCE,', ISO, 'successor lookup'],
  ['C22', 'policy replay lookup scope', P, 'where: { ...scope, intent_id: input.intentId },', 'where: { intent_id: input.intentId },', ISO, 'policy replay lookup'],
  ['C22', 'latest version lookup scope', P, 'where: scope,', 'where: {},', ISO, 'latest version lookup'],
  ['C22', 'effective policy lookup scope', P, 'where: { ...deliveryScope(actor), effective_from: { lte: now } },', 'where: { effective_from: { lte: now } },', ISO, 'effective policy lookup'],
  ['C23', 'guardian link tenant', W, 'tenant_id: actor.tenantId,\n      student_id: issue.student_id,', 'student_id: issue.student_id,', ISO, 'a link of another tenant'],
  ['C23', 'guardian record tenant', W, 'tenant_id: actor.tenantId, user_id: { not: null }', 'user_id: { not: null }', ISO, 'a guardian record of another tenant'],
];

const source = (file) => resolve('backend/src', file);
const config = ts.getParsedCommandLineOfConfigFile(resolve('backend/tsconfig.json'), {}, {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic: (diagnostic) => assert.fail(String(diagnostic.messageText)),
});
const overrides = new Map();
const versions = new Map();
const targets = [...new Set(M.map((row) => source(row[2])))];
const service = ts.createLanguageService({
  getCompilationSettings: () => ({ ...config.options, noEmit: true, incremental: false }),
  getScriptFileNames: () => targets,
  getScriptVersion: (file) => String(versions.get(file) ?? 0),
  getScriptSnapshot: (file) => {
    const text = overrides.get(file) ?? ts.sys.readFile(file);
    return text === undefined ? undefined : ts.ScriptSnapshot.fromString(text);
  },
  getCurrentDirectory: () => resolve('backend'),
  getDefaultLibFileName: (options) => ts.getDefaultLibFilePath(options),
  fileExists: ts.sys.fileExists,
  readFile: ts.sys.readFile,
  readDirectory: ts.sys.readDirectory,
  directoryExists: ts.sys.directoryExists,
  getDirectories: ts.sys.getDirectories,
  // pnpm links packages: without realpath a second, ungenerated client is resolved.
  realpath: ts.sys.realpath,
});
const typeErrors = (file) =>
  [...service.getSyntacticDiagnostics(file), ...service.getSemanticDiagnostics(file)].map((diagnostic) =>
    ts.flattenDiagnosticMessageText(diagnostic.messageText, ' '),
  );

function jest(spec) {
  const report = join(out, 'jest.json');
  writeFileSync(report, '');
  spawnSync('pnpm', ['exec', 'jest', `src/${spec}`, '--json', `--outputFile=${report}`], {
    cwd: resolve('backend'),
    encoding: 'utf8',
  });
  const result = JSON.parse(readFileSync(report, 'utf8'));
  const cases = result.testResults.flatMap((suite) => suite.assertionResults);
  assert.ok(cases.length > 0, `${spec} did not load`);
  return { result, failed: cases.filter((c) => c.status === 'failed') };
}
const porcelain = () => execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' });

assert.equal(porcelain(), '', 'start from a clean tree');
for (const file of targets) assert.deepEqual(typeErrors(file), [], `original ${file} must type-check`);

// A later refactor can duplicate or remove an anchor: refuse before any mutant runs.
const stale = M.filter(([, , file, find]) => readFileSync(source(file), 'utf8').split(find).length !== 2);
assert.deepEqual(stale.map(([criterion, label]) => `${criterion} ${label}`), [], 'anchors must each occur exactly once');

const only = process.argv[2] ? new RegExp(`^(${process.argv[2]})$`) : null;
let failures = 0;
const lines = [];
for (const [criterion, label, file, find, replace, spec, expected] of M) {
  if (only && !only.test(criterion)) continue;
  const path = source(file);
  const original = readFileSync(path, 'utf8');
  const entry = { criterion, label, file: `backend/src/${file}`, test: `backend/src/${spec}` };
  try {
    assert.equal(original.split(find).length - 1, 1, 'mutation anchor must occur exactly once');
    const mutant = original.replace(find, () => replace);
    overrides.set(path, mutant);
    versions.set(path, (versions.get(path) ?? 0) + 1);
    // Every target, not only the edited file: a changed export can break its callers.
    assert.deepEqual(targets.flatMap(typeErrors), [], 'invalid mutant: does not type-check');
    writeFileSync(path, mutant);
    const red = jest(spec);
    const hit = red.failed.find((c) => c.fullName.includes(expected));
    assert.ok(hit, `mapped test "${expected}" did not fail`);
    entry.red = `FAIL ${hit.fullName} :: ${hit.failureMessages[0]
      .replace(/\u001b\[[0-9;]*m/g, '')
      .split('\n')
      .filter((line) => line.trim())
      .slice(0, 2)
      .join(' | ')} (${red.failed.length} failed of ${red.result.numTotalTests})`;
  } catch (error) {
    failures += 1;
    entry.problem = error.message;
  } finally {
    writeFileSync(path, original);
    overrides.delete(path);
    versions.set(path, (versions.get(path) ?? 0) + 1);
  }
  const green = jest(spec);
  assert.equal(green.failed.length, 0, `${spec} must pass after restore`);
  assert.equal(porcelain(), '', 'tree must be clean after restore');
  entry.green = `PASS ${expected}: ${green.result.numPassedTests} passed, 0 failed; git status --porcelain empty`;
  console.log(JSON.stringify(entry));
  lines.push(JSON.stringify(entry));
}
// Written after the last clean-tree check, and only for a whole run.
if (only) {
  writeFileSync('docs/evidence/module-build-sync-offline-r3-mutations-routes.jsonl', `${lines.join('\n')}\n`);
} else {
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const summary = JSON.stringify({ head, mutants: lines.length, problems: failures });
  writeFileSync('docs/evidence/module-build-sync-offline-r3-mutations.jsonl', `${[...lines, summary].join('\n')}\n`);
}
console.log(`MUTATIONS_${failures ? 'FAIL' : 'PASS'}: ${failures} problem(s)`);
process.exit(failures ? 1 : 0);
