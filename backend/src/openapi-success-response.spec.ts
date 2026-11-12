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
  'post /api/v1/staff',
  'delete /api/v1/staff/{id}',
  'post /api/v1/attendance/records',
  'get /api/v1/attendance/records/{id}',
  'patch /api/v1/attendance/records/{id}',
  'delete /api/v1/attendance/records/{id}',
  'get /api/v1/institution/junior-secondary/club-memberships',
  'get /api/v1/exams/student/{studentId}/seating',
];

/**
 * Deliberate, not base debt. POST /api/v1/contact is paused (OWNER-LEGAL-001,
 * commit e6818f0a0): every submission is refused with 410 and nothing succeeds,
 * so the committed contract documents 410 and no 2xx. Kept apart from
 * BASE_NO_2XX so that list does not grow.
 */
const PAUSED_NO_2XX = [
  'post /api/v1/contact',
  // Feature 66 (FR-008/FR-009/US-66.5): material files are off in release 1;
  // LmsFilesOffGuard answers 404 RELEASE.OPERATION.DISABLED and nothing succeeds.
  'post /api/v1/lms/materials/upload',
  'get /api/v1/lms/materials/{id}/download',
  'delete /api/v1/lms/materials/{id}/file',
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

  it('documents a 2xx on every operation except the base-owned debt', () => {
    expect(
      without2xx.filter(
        (op) => !BASE_NO_2XX.includes(op) && !PAUSED_NO_2XX.includes(op),
      ),
    ).toEqual([]);
  });

  it('keeps the base-debt list tight', () => {
    expect(BASE_NO_2XX.filter((op) => !without2xx.includes(op))).toEqual([]);
  });

  it('documents the paused contact route as 410 with no 2xx', () => {
    const contact = document.paths['/api/v1/contact'].post;
    expect(Object.keys(contact?.responses ?? {})).toContain('410');
    expect(without2xx).toEqual(expect.arrayContaining(['post /api/v1/contact']));
  });

  it('documents the reachable 404 but no write-only 409 on GET grade detail', () => {
    const responses =
      document.paths['/api/v1/grades/student/{studentId}/detailed'].get
        ?.responses ?? {};
    expect(Object.keys(responses)).not.toContain('409');
    expect(Object.keys(responses)).toContain('404');
  });
});
