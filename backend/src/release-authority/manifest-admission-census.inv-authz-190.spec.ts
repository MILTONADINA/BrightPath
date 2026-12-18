/**
 * INV-AUTHZ-190 census: route guards, handlers and services alike.
 *
 * 1. Staging admission list: no file under backend/src other than
 *    runtime-operation-admission.helper.ts reads `.admitted` of the staging
 *    admission list (ReleaseAdmissionSet, its `finance` subset, the identity
 *    or finance projections of it, or their EMPTY_* values). Every other
 *    reader goes through stagingListNames/stagingListEntries, which answer
 *    nothing in a release-restricted runtime. No exception.
 * 2. Static admitted sets: a module-level constant whose name says it lists
 *    admitted/enabled operations, rows or requirements may be read ONLY inside
 *    the legacy-term closure of releaseTermAdmits/releaseRequestAdmits (or
 *    through a class property read only there). Any other read is a second,
 *    hard-coded admission list. A reviewed exception must carry a written
 *    reason and fails here as soon as it is stale.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import * as ts from 'typescript';

const SRC = join(__dirname, '..');
const HELPER = 'release-authority/runtime-operation-admission.helper.ts';

const STAGING_TYPES =
  /\b(ReleaseAdmissionSet|FinanceCollectionReleaseAdmission|FinanceAdjustmentsReleaseAdmission|IdentityReleaseList|StagingAdmissionList)\b/;
const STAGING_VALUES = new Set([
  'EMPTY_RELEASE_ADMISSION',
  'EMPTY_FINANCE_RELEASE_ADMISSION',
]);
const STATIC_SET_NAME = /^[A-Z0-9_]*(ADMITTED|ENABLED)[A-Z0-9_]*$/;
const STATIC_SET_SUBJECT = /(OPERATION|ROWS|REQUIREMENT)/;
const TERM_CALLS = new Set(['releaseTermAdmits', 'releaseRequestAdmits']);

/**
 * Static admitted sets still read outside the single admission term. These are
 * UNCONVERTED INV-AUTHZ-190 debt, not reviewed exceptions: the list is
 * shrink-only (STATIC_SET_DEBT_CEILING) and every entry is marked as debt.
 * Each entry: `file::NAME` -> reason. Stale entries fail.
 */
export const STATIC_SET_EXCEPTIONS: Readonly<Record<string, string>> = {
  'activities/activities-operations.ts::ENABLED_ACTIVITY_OPERATIONS':
    'UNCONVERTED INV-AUTHZ-190 debt (T2 2026-12-18): DI-provided activity operation set read by ActivitiesOperationGuard; refused in production today; needs the term plus its register-cell term.',
  'admissions/admissions-release-profile.ts::PROFILE_ADMITTED_EVIDENCE_ITEM_OPERATIONS':
    'UNCONVERTED INV-AUTHZ-190 debt (T2 2026-12-18): per-profile admissions evidence-item operation table; needs the term per route.',
  'admissions/admissions-release-profile.ts::PROFILE_ADMITTED_ROWS':
    'UNCONVERTED INV-AUTHZ-190 debt (T2 2026-12-18): per-profile admissions row table consulted by the admissions route gates; needs the term per route.',
  'alumni-outcomes/alumni-journey-claims.helper.ts::ADMITTED_ALUMNI_OFFLINE_OPERATIONS':
    'UNCONVERTED INV-AUTHZ-190 debt (T2 2026-12-18): offline-claim operation list (empty) read when no server authority is current; not a route gate, needs a design decision.',
  'alumni/alumni-dm-operations.ts::DEFAULT_ALUMNI_DM_ENABLED_OPERATIONS':
    'UNCONVERTED INV-AUTHZ-190 debt (T2 2026-12-18): DI-provided alumni directory/mentorship operation set read by AlumniDmOperationGuard; needs the term plus cells.',
  'assets/journeys/asj-admission.guard.ts::ASSET_JOURNEY_ADMITTED_OPERATIONS':
    'UNCONVERTED INV-AUTHZ-190 debt (T2 2026-12-18): default parameter of the asset-journey admission guard; needs the term plus cells.',
  'cohort-profiles/release-operation-admission.service.ts::PROFILE_ENABLED_OPERATIONS':
    'UNCONVERTED INV-AUTHZ-190 debt (T2 2026-12-18): profile-enabled operation list of the cohort release-operation admission service; needs reconciling with the ADR-007 decision.',
  'common/capabilities/durable-process-release-comms.capabilities.ts::DURABLE_PROCESS_COMMS_ADMITTED_OPERATIONS':
    'UNCONVERTED INV-AUTHZ-190 debt (T2 2026-12-18): durable-process communications operation set asserted in service code; needs the request-based term.',
  'common/capabilities/file-issuance.capabilities.ts::FILE_ISSUANCE_ADMITTED_OPERATIONS':
    'UNCONVERTED INV-AUTHZ-190 debt (T2 2026-12-18): file-issuance admission guard set; needs the term plus cells.',
  'common/capabilities/ict-support.capabilities.ts::ICT_ROWS_ADMITTED_BY_FIRST_SCHOOL_PORTAL_V1':
    'UNCONVERTED INV-AUTHZ-190 debt (T2 2026-12-18): ICT devices/services/tickets release guards read this row list; needs the term plus cells.',
  'common/capabilities/institution-model-authority.capabilities.ts::ADMITTED_MERCHANT_PROVIDER_OPERATIONS':
    'UNCONVERTED INV-AUTHZ-190 debt (T2 2026-12-18): merchant-provider operation list (provider authority, not a route gate); needs a design decision.',
  'counseling/counseling-profile.guard.ts::ENABLED_COUNSELING_OPERATIONS':
    'UNCONVERTED INV-AUTHZ-190 debt (T2 2026-12-18): counseling profile route guard set; needs the term plus cells.',
  'integrations/webhook-admission.guard.ts::WEBHOOK_ADMITTED_ROWS':
    'UNCONVERTED INV-AUTHZ-190 debt (T2 2026-12-18): webhook feature admission default rows; needs the term plus cells.',
  'learner-membership/learner-membership-operations.ts::ENABLED_LEARNER_MEMBERSHIP_OPERATIONS':
    'UNCONVERTED INV-AUTHZ-190 debt (T2 2026-12-18): learner-membership operation guard (DI) and the legacy progression release guard; needs the term plus cells.',
  'library/library-release-gate.guard.ts::LIBRARY_RELEASE_ENABLED_ROWS':
    'UNCONVERTED INV-AUTHZ-190 debt (T2 2026-12-18): library family release gate default rows; needs the term plus cells.',
  'security-ops/security-operations-incidents.helper.ts::ENABLED_PRIVACY_INCIDENT_OPERATIONS':
    'UNCONVERTED INV-AUTHZ-190 debt (T2 2026-12-18): privacy-incident route guard set; needs the term plus cells.',
  'staff/hr-prototype-containment.catalogue.ts::ADMITTED_HR_PROTOTYPE_OPERATION_IDS':
    'UNCONVERTED INV-AUTHZ-190 debt (T2 2026-12-18): HR prototype containment list (prototype routes held dark); needs a design decision before conversion.',
  'sync/native-offline-journeys.helper.ts::NATIVE_OFFLINE_ADMITTED_OPERATIONS':
    'UNCONVERTED INV-AUTHZ-190 debt (T2 2026-12-18): native offline intent operation list (offline envelope, not a route gate); needs a design decision.',
};

/**
 * Shrink-only ceiling of the debt list above: equal to its size. Converting an
 * entry removes it and lowers this number in the same change; raising it is a
 * weakened ratchet (RULES) and needs the CTO's recorded acceptance.
 */
export const STATIC_SET_DEBT_CEILING = 18;

function sources(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) sources(path, out);
    else if (
      entry.endsWith('.ts') &&
      !/\.(spec|test|e2e-spec)\.ts$|\.spec-helper\.ts$|\.d\.ts$/.test(entry)
    )
      out.push(path);
  }
  return out;
}

const FILES = sources(SRC).map((path) => ({
  rel: relative(SRC, path).split('\\').join('/'),
  sf: ts.createSourceFile(
    path,
    readFileSync(path, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  ),
}));

function walk(node: ts.Node, visit: (n: ts.Node) => void): void {
  visit(node);
  node.forEachChild((child) => walk(child, visit));
}

function line(sf: ts.SourceFile, node: ts.Node): number {
  return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
}

/** Names whose declared type is a staging admission list. */
function stagingNames(sf: ts.SourceFile): Set<string> {
  const names = new Set<string>(STAGING_VALUES);
  walk(sf, (n) => {
    if (
      (ts.isParameter(n) ||
        ts.isPropertyDeclaration(n) ||
        ts.isVariableDeclaration(n)) &&
      n.type &&
      STAGING_TYPES.test(n.type.getText(sf)) &&
      ts.isIdentifier(n.name)
    )
      names.add(n.name.text);
  });
  return names;
}

/** `x`, `this.x`, `x.finance`, `this.x.finance` -> x. */
function receiverName(expr: ts.Expression): string | null {
  let e = expr;
  if (ts.isPropertyAccessExpression(e) && e.name.text === 'finance')
    e = e.expression;
  if (ts.isIdentifier(e)) return e.text;
  if (
    ts.isPropertyAccessExpression(e) &&
    e.expression.kind === ts.SyntaxKind.ThisKeyword
  )
    return e.name.text;
  return null;
}

export function stagingListReads(): string[] {
  const out: string[] = [];
  for (const { rel, sf } of FILES) {
    if (rel === HELPER) continue;
    const names = stagingNames(sf);
    walk(sf, (n) => {
      if (ts.isPropertyAccessExpression(n) && n.name.text === 'admitted') {
        const recv = receiverName(n.expression);
        if (recv && names.has(recv))
          out.push(`${rel}:${line(sf, n)} ${n.getText(sf)}`);
      }
      if (
        ts.isVariableDeclaration(n) &&
        ts.isObjectBindingPattern(n.name) &&
        n.initializer &&
        names.has(receiverName(n.initializer) ?? '') &&
        n.name.elements.some((el) => el.getText(sf).includes('admitted'))
      )
        out.push(`${rel}:${line(sf, n)} destructured admitted`);
    });
  }
  return out.sort();
}

function insideLegacyTerm(node: ts.Node): boolean {
  for (let p: ts.Node | undefined = node; p; p = p.parent) {
    const call = p.parent;
    if (
      call &&
      ts.isCallExpression(call) &&
      ts.isIdentifier(call.expression) &&
      TERM_CALLS.has(call.expression.text) &&
      call.arguments[1] === p &&
      (ts.isArrowFunction(p) || ts.isFunctionExpression(p))
    )
      return true;
  }
  return false;
}

function isDeclarationOrSpecifier(id: ts.Identifier): boolean {
  const p = id.parent;
  return (
    (ts.isVariableDeclaration(p) && p.name === id) ||
    ts.isImportSpecifier(p) ||
    ts.isExportSpecifier(p) ||
    ts.isImportClause(p)
  );
}

/** Static admitted-set declarations: NAME -> declaring file. */
export function staticAdmittedSets(): Map<string, string> {
  const out = new Map<string, string>();
  for (const { rel, sf } of FILES)
    for (const stmt of sf.statements) {
      if (!ts.isVariableStatement(stmt)) continue;
      for (const d of stmt.declarationList.declarations) {
        if (!ts.isIdentifier(d.name) || !d.initializer) continue;
        const name = d.name.text;
        const text = `${d.type?.getText(sf) ?? ''} ${d.initializer.getText(sf)}`;
        if (
          STATIC_SET_NAME.test(name) &&
          STATIC_SET_SUBJECT.test(name) &&
          /Set\b|\[\]|\bimmutableSet\(|^\s*\[|readonly\s/.test(text)
        )
          out.set(name, rel);
      }
    }
  return out;
}

/** `file::NAME` of every static admitted set read outside the single term. */
export function staticSetReads(): Map<string, string[]> {
  const sets = staticAdmittedSets();
  const out = new Map<string, string[]>();
  const add = (key: string, at: string) =>
    out.set(key, [...(out.get(key) ?? []), at]);
  for (const { rel, sf } of FILES) {
    const viaProperty = new Map<string, string>();
    walk(sf, (n) => {
      if (!ts.isIdentifier(n) || !sets.has(n.text)) return;
      if (isDeclarationOrSpecifier(n)) return;
      const key = `${sets.get(n.text)}::${n.text}`;
      const p = n.parent;
      if (
        ts.isPropertyDeclaration(p) &&
        p.initializer === n &&
        ts.isIdentifier(p.name)
      ) {
        viaProperty.set(p.name.text, key);
        return;
      }
      if (!insideLegacyTerm(n)) add(key, `${rel}:${line(sf, n)}`);
    });
    if (viaProperty.size === 0) continue;
    walk(sf, (n) => {
      if (
        ts.isPropertyAccessExpression(n) &&
        n.expression.kind === ts.SyntaxKind.ThisKeyword &&
        viaProperty.has(n.name.text) &&
        !insideLegacyTerm(n)
      )
        add(
          viaProperty.get(n.name.text)!,
          `${rel}:${line(sf, n)} this.${n.name.text}`,
        );
    });
  }
  return out;
}

describe('INV-AUTHZ-190 census: one admission term at every level', () => {
  it('scans the backend sources', () => {
    expect(FILES.length).toBeGreaterThan(1000);
    expect(FILES.map((f) => f.rel)).toContain(HELPER);
  });

  it('1. only the admission helper reads the staging admission list', () => {
    expect(stagingListReads()).toEqual([]);
  });

  it('2. no static admitted set is read outside the single admission term', () => {
    const reads = staticSetReads();
    const unexcused = [...reads.entries()]
      .filter(([key]) => !(key in STATIC_SET_EXCEPTIONS))
      .map(([key, at]) => `${key} <- ${at.join(', ')}`)
      .sort();
    expect(unexcused).toEqual([]);
  });

  it('3. every reviewed exception carries a reason and is not stale', () => {
    const reads = staticSetReads();
    for (const [key, reason] of Object.entries(STATIC_SET_EXCEPTIONS)) {
      expect({ key, reason: reason.trim().length >= 40 }).toEqual({
        key,
        reason: true,
      });
      expect({ key, stillRead: reads.has(key) }).toEqual({
        key,
        stillRead: true,
      });
    }
  });

  it('4. the debt list is shrink-only: its size equals the ceiling and every entry is marked debt', () => {
    const entries = Object.entries(STATIC_SET_EXCEPTIONS);
    expect(entries.length).toBe(STATIC_SET_DEBT_CEILING);
    const unmarked = entries
      .filter(
        ([, reason]) => !reason.startsWith('UNCONVERTED INV-AUTHZ-190 debt'),
      )
      .map(([key]) => key);
    expect(unmarked).toEqual([]);
  });

  it('the census sees the converted sets inside the term (not vacuous)', () => {
    const sets = staticAdmittedSets();
    expect(sets.get('ENABLED_BACKUP_OPERATIONS')).toBe(
      'backup/backup-profile.guard.ts',
    );
    expect(sets.get('EMPLOYMENT_ADMITTED_OPERATIONS')).toBe(
      'common/capabilities/employment-relationships.capabilities.ts',
    );
  });
});
