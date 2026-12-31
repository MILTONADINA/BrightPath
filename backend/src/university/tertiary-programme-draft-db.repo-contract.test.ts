import { Test } from '@nestjs/testing';
import { execFileSync } from 'child_process';
import { join } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateProgrammeDraftVersionDto } from './dto/tertiary-programme-draft.dto';
import {
  ACTOR,
  PROGRAMME,
  SCHOOL,
  TENANT,
  buildWriterPrisma,
  emptyState,
  type Row,
} from './tertiary-programme-draft.spec-helper';
import { UniversityProgrammeDraftService } from './university-programme-draft.service';
import { universityTestContext } from './university-test-context.spec-helper';

/**
 * STRUCT-PROG-004/005, database half: the row the real writer hands to
 * `create` is inserted, as service_role, into the whole migration chain
 * replayed into an in-process PostgreSQL. A *.repo-contract.test.ts because it
 * reads outside backend/ (INV-VERIFY-010).
 */

type Result = { rows?: Row[]; error?: string; code?: string };

const FACULTY = 'fa000000-0000-4000-8000-000000000001';
const DEPARTMENT = 'de000000-0000-4000-8000-000000000001';

const literal = (value: unknown): string => {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') return String(value);
  if (value instanceof Date) return `'${value.toISOString()}'`;
  if (Array.isArray(value)) {
    return `ARRAY[${value.map(literal).join(',')}]::text[]`;
  }
  return `'${String(value).replace(/'/g, "''")}'`;
};

const insert = (table: string, row: Row) =>
  `INSERT INTO public.${table} (${Object.keys(row).join(', ')})
   VALUES (${Object.values(row).map(literal).join(', ')})`;

/** What the real service passes to `tertiary_programme_versions.create`. */
async function writerRow(): Promise<Row> {
  const state = emptyState();
  const moduleRef = await Test.createTestingModule({
    providers: [
      UniversityProgrammeDraftService,
      { provide: PrismaService, useValue: await buildWriterPrisma(state) },
    ],
  }).compile();
  const service = moduleRef.get(UniversityProgrammeDraftService);
  const dto: CreateProgrammeDraftVersionDto = {
    intent_id: 'db-intent-1',
    organization_id: SCHOOL,
    programme_key: 'BSC-CS',
    academic_program_id: PROGRAMME,
    base_version: 0,
    components: ['MTH101'],
    rule_provenance: ['rule-catalogue-2027-01'],
    effective_from: '2027-01-01',
  };
  await service.createVersion(
    universityTestContext(TENANT, ACTOR, 'registrar', SCHOOL),
    dto,
  );
  // The double adds its own id; the database default supplies the real one.
  const data = { ...state.programmes[0] };
  delete data.id;
  return data;
}

describe('STRUCT-PROG-005 the writer row in PostgreSQL', () => {
  let results: Result[];

  beforeAll(async () => {
    const statements = [
      [
        'SET session_replication_role = replica',
        insert('tenants', {
          id: TENANT,
          name: 't',
          type: 'school',
          slug: 't',
          country_code: 'KE',
        }),
        insert('organizations', {
          id: SCHOOL,
          tenant_id: TENANT,
          name: 'a',
          type: 'school',
        }),
        insert('faculties', {
          id: FACULTY,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          faculty_name: 'f',
          faculty_code: 'F1',
        }),
        insert('academic_departments', {
          id: DEPARTMENT,
          tenant_id: TENANT,
          faculty_id: FACULTY,
          name: 'd',
          code: 'D1',
        }),
        'SET session_replication_role = origin',
      ].join(';'),
      `SET ROLE service_role; ${insert('academic_programs', {
        id: PROGRAMME,
        tenant_id: TENANT,
        department_id: DEPARTMENT,
        name: 'p',
        code: 'P1',
        program_type: 'degree',
        duration_years: 3,
        total_credits: 360,
      })}; RESET ROLE`,
      `SET ROLE service_role; ${insert(
        'tertiary_programme_versions',
        await writerRow(),
      )}; RESET ROLE`,
      `SELECT programme_key, version, academic_program_id
       FROM public.tertiary_programme_versions`,
    ];
    const out = execFileSync(
      process.execPath,
      [join(__dirname, '../billing/nb-academic-structure-pglite-runner.mjs')],
      { input: JSON.stringify(statements), maxBuffer: 16 * 1024 * 1024 },
    );
    const parsed: { results: Result[] } = JSON.parse(out.toString());
    results = parsed.results;
  }, 300_000);

  it('AC3 accepts the writer row, which names the programme record', () => {
    expect(results.map((result) => result.error)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    expect(results[3].rows).toEqual([
      {
        programme_key: 'BSC-CS',
        version: 1,
        academic_program_id: PROGRAMME,
      },
    ]);
  });
});
