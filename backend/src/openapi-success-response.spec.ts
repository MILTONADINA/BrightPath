import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { OpenAPIObject } from '@nestjs/swagger';
import { DepartmentsController } from './departments/departments.controller';
import { ExamsOperationsController } from './exams/exams-operations.controller';
import { GradesReportsController } from './grades/grades-reports.controller';
import { GradesController } from './grades/grades.controller';
import { HodController } from './hod/hod.controller';

const RESPONSES = 'swagger/apiResponse';
const METHODS = ['get', 'put', 'post', 'delete', 'patch'] as const;

type Handler = (...args: never[]) => unknown;
const documented = (target: object): string[] =>
  Object.keys(Reflect.getMetadata(RESPONSES, target) ?? {});

/**
 * Operations that already documented no 2xx at the base. This list may only
 * shrink: the test below fails when an entry gains a 2xx so it must be removed.
 */
const BASE_NO_2XX = [
  'post /api/v1/attendance/records',
  'get /api/v1/attendance/records/{id}',
  'patch /api/v1/attendance/records/{id}',
  'delete /api/v1/attendance/records/{id}',
  'get /api/v1/institution/junior-secondary/club-memberships',
  'get /api/v1/exams/student/{studentId}/seating',
];

/**
 * Deliberate, not base debt. POST /api/v1/contact is paused (OWNER-LEGAL-001,
 * LB-08 interim; feature 04 FR-017): every submission is refused with 503
 * CONTACT_FORM_PAUSED and nothing succeeds, so the committed contract
 * documents that 503 and no 2xx. Kept apart from BASE_NO_2XX so that list
 * does not grow.
 */
const PAUSED_NO_2XX = [
  'post /api/v1/contact',
  // Feature 66 (FR-008/FR-009/US-66.5): material files are off in release 1;
  // LmsFilesOffGuard answers 404 RELEASE.OPERATION.DISABLED and nothing succeeds.
  'post /api/v1/lms/materials/upload',
  'get /api/v1/lms/materials/{id}/download',
  'delete /api/v1/lms/materials/{id}/file',
  // Feature 26/54: the legacy client-path upload is always refused with 403
  // STORAGE.TRANSFER.LEGACY_UPLOAD_DISABLED; uploads use a NestJS reservation.
  'post /api/v1/storage/upload',
  // Feature 60: the retention run refuses before any read with 503
  // CONDUCT.RETENTION.CONCURRENCY_UNAVAILABLE until the per-tenant single-run
  // guard exists, and the spec names no result fields, so no 2xx is published
  // (gate 56 residuals B stopped documenting a success the build never sends).
  // Remove this entry in the change that builds the guard and the run.
  'post /api/v1/disciplinary/conduct/retention-runs',
  // Feature 74 (O-74-3): provider data import is refusal-only in release 1
  // (Promise<never>; the exchange.import.create grant set is empty) and the
  // spec defines no import success body. Remove this entry when import is built.
  'post /api/v1/exchange/imports',
];

describe('read routes behind the assessment migration gate', () => {
  it.each<[string, Handler]>([
    [
      'DepartmentsController.getStats',
      DepartmentsController.prototype.getStats as Handler,
    ],
    [
      'ExamsOperationsController.getExamReportStats',
      ExamsOperationsController.prototype.getExamReportStats as Handler,
    ],
    [
      'GradesReportsController.getTranscript',
      GradesReportsController.prototype.getTranscript as Handler,
    ],
    ['HodController.getStats', HodController.prototype.getStats as Handler],
  ])('%s documents its 200 beside the 503', (_name, handler) => {
    expect(documented(handler)).toEqual(expect.arrayContaining(['200', '503']));
  });
});

describe('GradesController error documentation', () => {
  // The read route can 404: assertStudentGradeAccess throws NotFoundException for
  // a student outside the tenant (grades-read-authorization.helper.ts). Only the
  // write-only 409 must stay off it. The class itself documents only the
  // actor/tenant refusals (401/403, INV-TENANCY-012), never a write error.
  it('keeps the write-only 409 off the read route and the class', () => {
    expect(documented(GradesController).sort()).toEqual(['401', '403']);
    const read = documented(
      GradesController.prototype.getStudentDetailed as Handler,
    );
    expect(read).not.toContain('409');
    expect(read).toEqual(expect.arrayContaining(['200', '403', '404']));
  });

  it.each(['create', 'createBulk', 'upsert', 'bulkUpsert', 'update'] as const)(
    '%s documents the grade-write errors',
    (name) => {
      expect(documented(GradesController.prototype[name] as Handler)).toEqual(
        expect.arrayContaining(['404', '409', '503']),
      );
    },
  );
});

describe('committed openapi.json success responses', () => {
  const document: OpenAPIObject = JSON.parse(
    readFileSync(join(__dirname, '..', 'openapi.json'), 'utf8'),
  );
  const without2xx: string[] = [];
  for (const [path, item] of Object.entries(document.paths)) {
    for (const method of METHODS) {
      const operation = item[method];
      if (
        operation &&
        !Object.keys(operation.responses).some((code) => /^2/.test(code))
      ) {
        without2xx.push(`${method} ${path}`);
      }
    }
  }

  /**
   * Operations the contract itself declares unreachable: a release-disabled
   * route documents a 404 whose description starts with the typed denial
   * (RELEASE.OPERATION.DISABLED / "Disabled operation", FR-017 of the
   * features that keep a row disabled), and a retired route documents 410.
   * Nothing succeeds on them, so they publish no 2xx. A live route that only
   * mentions the denial among other 404 causes is NOT exempt.
   */
  const declaredRefusalOnly = (op: string): boolean => {
    const [method, path] = op.split(' ');
    const operation = document.paths[path]?.[
      method as (typeof METHODS)[number]
    ] as
      | {
          responses?: Record<string, { description?: string }>;
          deprecated?: boolean;
          summary?: string;
        }
      | undefined;
    const responses = operation?.responses ?? {};
    const notFound = responses['404']?.description ?? '';
    // A retired legacy route (deprecated + "Retired:" summary) always refuses
    // with its declared 4xx; publishing a 2xx for it would be a false contract.
    const retired =
      operation?.deprecated === true &&
      /^Retired:/.test(operation.summary ?? '');
    return (
      '410' in responses ||
      /^(RELEASE\.OPERATION\.DISABLED|Disabled operation)/.test(notFound) ||
      retired
    );
  };

  it('documents a 2xx on every operation except the base-owned debt', () => {
    expect(
      without2xx.filter(
        (op) =>
          !BASE_NO_2XX.includes(op) &&
          !PAUSED_NO_2XX.includes(op) &&
          !declaredRefusalOnly(op),
      ),
    ).toEqual([]);
  });

  it('exempts a declared refusal only when it really publishes no 2xx', () => {
    const exempt = without2xx.filter(declaredRefusalOnly);
    expect(exempt).toEqual(
      expect.arrayContaining([
        'post /api/v1/users',
        'post /api/v1/sync/{table}',
        'patch /api/v1/tvet/competency-units/{id}',
        'delete /api/v1/tvet/assessments/{id}',
      ]),
    );
    expect(declaredRefusalOnly('delete /api/v1/departments/{id}')).toBe(false);
  });

  it('keeps the base-debt list tight', () => {
    expect(BASE_NO_2XX.filter((op) => !without2xx.includes(op))).toEqual([]);
  });

  it('keeps the paused list tight: every entry publishes no 2xx and documents its typed refusal', () => {
    // A typed refusal code such as CONTACT_FORM_PAUSED or RELEASE.OPERATION.DISABLED;
    // the generic 401/403/503 boilerplate carries none.
    const typedCode = /\b[A-Z][A-Z0-9]*(?:[._][A-Z0-9]+)+\b/;
    const refusals = (op: string): string[] => {
      const [method, path] = op.split(' ');
      const operation = document.paths[path]?.[
        method as (typeof METHODS)[number]
      ] as { responses?: Record<string, { description?: string }> } | undefined;
      return Object.entries(operation?.responses ?? {})
        .filter(([code]) => /^[45]/.test(code))
        .filter(([, response]) => typedCode.test(response.description ?? ''))
        .map(([code]) => code);
    };
    // An entry whose route gained a 2xx (or left the contract) must be removed.
    expect(PAUSED_NO_2XX.filter((op) => !without2xx.includes(op))).toEqual([]);
    // An entry that no longer says why nothing succeeds is a silent lie.
    expect(PAUSED_NO_2XX.filter((op) => refusals(op).length === 0)).toEqual([]);
  });

  it('documents the paused contact route as 503 CONTACT_FORM_PAUSED with no 2xx', () => {
    const contact = document.paths['/api/v1/contact'].post;
    const responses = (contact?.responses ?? {}) as Record<
      string,
      { description?: string }
    >;
    expect(Object.keys(responses)).toContain('503');
    expect(responses['503'].description).toContain('CONTACT_FORM_PAUSED');
    expect(without2xx).toEqual(
      expect.arrayContaining(['post /api/v1/contact']),
    );
  });

  it('documents the reachable 404 but no write-only 409 on GET grade detail', () => {
    const responses =
      document.paths['/api/v1/grades/student/{studentId}/detailed'].get
        ?.responses ?? {};
    expect(Object.keys(responses)).not.toContain('409');
    expect(Object.keys(responses)).toContain('404');
  });
});
