/**
 * Feature 30 FR-081. The FR-072 reader checks no issuer, so "a school
 * administrator granted it" rests on this module being the only writer of a
 * role-less, non-delegable school row that names a catalogue capability.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { assertCataloguedOperations } from '../auth/principal-capabilities.helper';
import { PRINCIPAL_OPERATION_METADATA } from '../common/capabilities/principal-capabilities.capabilities';
import {
  SCHOOL_CAPABILITIES,
  isSchoolCapability,
} from '../auth/role-grants/school-capability.catalogue';
import { grantRowWriters } from './testing/grant-row-writer-census';

const backend = resolve(__dirname, '../..');
const ids = Object.keys(SCHOOL_CAPABILITIES);

// The application source with its .cjs and .mjs test runners, and the scripts
// that run against a database. Specs and fixtures are not writers in service.
const sources = ['src', 'scripts'].flatMap((tree) =>
  readdirSync(join(backend, tree), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(ts|mjs|cjs|js)$/.test(file))
    .filter((file) => !/(\.spec|\.test|\.fixtures?|spec-helper)\./.test(file))
    .filter((file) => !file.split(sep).includes('testing'))
    .map((file) => ({
      file: relative(backend, join(backend, tree, file))
        .split(sep)
        .join('/'),
      text: readFileSync(join(backend, tree, file), 'utf8'),
    })),
);
const census = grantRowWriters(sources);

describe('FR-081 no other writer makes a capability grant', () => {
  it('the generic issue route refuses every capability id', () => {
    for (const id of ids) {
      expect(PRINCIPAL_OPERATION_METADATA[id]).toBeUndefined();
      expect(() => assertCataloguedOperations([id])).toThrow();
    }
  });

  it('no approver naming operation is a capability id', () => {
    expect(isSchoolCapability('school.named_approver.payroll')).toBe(false);
    expect(ids.filter((id) => id.startsWith('school.named_approver.'))).toEqual(
      [],
    );
  });

  it('the census reports each planted writer', () => {
    const planted = [
      {
        file: 'a.ts',
        text: 'await tx.access_grants.createManyAndReturn({ data: [] });',
      },
      { file: 'b.ts', text: 'data: { access_grants: { create: row } }' },
      { file: 'c.ts', text: 'insert into public.access_grants (id) values' },
      { file: 'd.ts', text: 'tx.access_grants.updateManyAndReturn({})' },
      { file: 'e.ts', text: 'await store.createGrant(row);' },
      { file: 'f.ts', text: 'return issueGrantIn(deps, store);' },
      { file: 'g.ts', text: 'tx.privacy_incident_access_grants.create({})' },
    ];
    expect(grantRowWriters(planted)).toEqual({
      inserts: ['a.ts', 'b.ts', 'c.ts'],
      updates: ['d.ts'],
      storeCreates: ['e.ts'],
      issues: ['f.ts'],
    });
  });

  it('grant rows are inserted only by these files', () => {
    // The first two entries are new with the catalogue addendum (ledger BM-155):
    // the census now also reads backend/scripts and the test runners.
    // Review: merge-receipts/verifier-catalogue-addendum-da5f9caf5b.json
    // supervisor ruling 2026-12-23, owner confirms before main
    expect(census.inserts).toEqual([
      // Operator bootstrap: platform role rows only, no school.
      'scripts/bootstrap-hosted-operator.mjs',
      // A test runner: its role-less row names fixture.read, no capability.
      'src/auth/principal-exit-fence.count.pglite-runner.cjs',
      // The grant store: every role-less row goes through it.
      'src/auth/principal-grant.store.ts',
      // Role grants only: each writes a role.
      'src/auth/role-grants/platform-grant-issue.helper.ts',
      'src/auth/role-grants/platform-operator-bootstrap.helper.ts',
      'src/auth/role-grants/release-owner-grant.helper.ts',
      'src/auth/role-grants/role-grant-issue.helper.ts',
      // Feature 30 "Founder set-up grants": the persistence proof, and the
      // founding sign-up's closed list of named set-up grants.
      'src/school-signup/founder-setup-grants.persistence-runner.cjs',
      'src/school-signup/school-signup-setup-grants.helper.ts',
    ]);
  });

  it('grant rows are updated only by these files', () => {
    expect(census.updates).toEqual([
      // Revoke, reinstate and narrow. The generic routes refuse a grant with an
      // operation the actor cannot delegate, and nobody delegates a capability.
      'src/auth/principal-grant.store.ts',
      // Erasure: ends rows, never opens or moves one.
      'src/gdpr/gdpr-canonical-membership.helper.ts',
    ]);
  });

  it('the grant store is asked to create only by these files', () => {
    expect(census.storeCreates).toEqual([
      // The approver-naming store, which the capability route writes through.
      'src/approver-grants/approver-grants-store.helper.ts',
      'src/auth/principal-grant-issue.helper.ts',
      // A narrowing copies a row it was given and may only remove access.
      'src/auth/principal-grant-transition.helper.ts',
      // A research funding grant, not an access grant.
      'src/university/university-research-grants.controller.ts',
    ]);
  });

  it('and the issue helper is called only by these three', () => {
    expect(census.issues).toEqual([
      // Approver naming: operations are school.named_approver.<family>.
      'src/approver-grants/approver-grants-lifecycle.helper.ts',
      // The generic route: refuses a capability id before any read (above).
      'src/auth/principal-capabilities.service.ts',
      'src/school-capability-grants/school-capability-grants.lifecycle.helper.ts',
    ]);
  });
});
