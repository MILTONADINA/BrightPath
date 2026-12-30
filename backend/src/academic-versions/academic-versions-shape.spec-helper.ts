import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import {
  ACTOR,
  INTENT,
  SCHOOL,
  TENANT,
  YEAR,
  prismaDouble,
} from './academic-versions-fixture.spec-helper';

/**
 * Response-shape fixtures of the feature-31 version reads (INV-CONTRACT-023):
 * whole rows with every column of the model in schema.prisma, served through
 * a double that honours `select` like the real client, so each spec judges
 * only the columns production returns.
 */
export const PUBLISHED_AT = new Date('2027-01-06T07:30:00.000Z');
const id = (n: number) =>
  `0a${String(n).padStart(6, '0')}-0000-4000-8000-000000000000`;

type Row = Record<string, unknown>;
type Models = Record<string, Record<string, jest.Mock>>;

export function versionRow(model: string, n: number, over: Row = {}): Row {
  const common = {
    id: id(n),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    version_no: 1,
    published_by: ACTOR,
    published_at: PUBLISHED_AT,
    intent_id: INTENT,
    intent_digest: 'digest',
  };
  const rows: Record<string, Row> = {
    academic_assignment_versions: {
      assignment_key: id(100 + n),
      staff_id: id(200 + n),
      cohort_version_id: id(300 + n),
      subject_code: 'MATH',
      effective_from: new Date('2027-01-06T00:00:00Z'),
      effective_to: null,
      status: 'published',
    },
    academic_cohort_versions: {
      cohort_key: id(100 + n),
      calendar_version_id: id(300 + n),
      name: 'Form 1 East',
      level_code: 'F1',
      capacity: 40,
      status: 'published',
    },
    academic_resource_versions: {
      resource_key: id(100 + n),
      name: 'Lab 2',
      resource_kind: 'laboratory',
      capacity: 32,
      effective_from: new Date('2027-01-06T00:00:00Z'),
      availability: [{ weekday: 1, starts_at: '08:00', ends_at: '16:00' }],
      accessibility: ['step_free_access'],
      safety_assertions: [
        {
          kind: 'fire_exit_inspection',
          evidence_ref: 'c-17',
          expires_on: '2027-01-31',
        },
        { kind: 'gas_shutoff', evidence_ref: 'c-18', expires_on: null },
      ],
      evidence_provenance: 'Site walk',
      status: 'published',
    },
    academic_calendar_versions: {
      academic_year_id: YEAR,
      status: 'published',
      created_by: ACTOR,
      created_at: PUBLISHED_AT,
      publish_intent_id: null,
    },
  };
  return { ...common, ...rows[model], ...over };
}

/** The feature-31 Prisma double, honouring `select` (see prisma-select.spec-helper.ts). */
export function shapeDouble(models: Models = {}): never {
  return selectHonouringPrisma(prismaDouble(models) as object) as never;
}
