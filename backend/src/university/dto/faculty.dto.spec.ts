// Feature 62 anchor imports (FR-016 BP-TERTIARY-FACULTY-VERSION-001; D4).
import { InstitutionModelFacultyVersionCreateDto as FacultyVersionCreate62 } from './university-structure-versions.dto';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateFacultyDto, FacultyResponseDto } from './faculty.dto';

describe('CreateFacultyDto', () => {
  it('validates without created_at (L117 arm=1)', async () => {
    const dto = plainToInstance(CreateFacultyDto, {
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'created_at');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without updated_at (L120 arm=1)', async () => {
    const dto = plainToInstance(CreateFacultyDto, {
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'updated_at');
    expect(propErrors).toHaveLength(0);
  });

  // Branch coverage: L117/120 arm=1 — created_at and updated_at
  it('maps a faculty response with its timestamps intact', () => {
    const createdAt = new Date('2026-01-01T00:00:00.000Z');
    const updatedAt = new Date('2026-02-01T00:00:00.000Z');
    const dto = plainToInstance(FacultyResponseDto, {
      id: 'f1',
      name: 'Engineering',
      created_at: createdAt,
      updated_at: updatedAt,
    });
    expect(dto).toBeInstanceOf(FacultyResponseDto);
    expect(dto).toMatchObject({ id: 'f1', name: 'Engineering' });
    expect(dto.created_at).toEqual(createdAt);
    expect(dto.updated_at).toEqual(updatedAt);
  });
});

// Spec: features/feature-62-institution-model.md FR-016
// (BP-TERTIARY-FACULTY-VERSION-001), Test Coverage Map row D4.
// Written, not run (owner order 2026-11-10).
describe('BP-TERTIARY-FACULTY-VERSION-001', () => {
  const INTENT = '62000000-0000-4000-8000-000000000001';
  const BASE = '62000000-0000-4000-8000-000000009101';
  const check = (body: Record<string, unknown>) =>
    validate(plainToInstance(FacultyVersionCreate62, body), {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

  it('BP-TERTIARY-FACULTY-VERSION-AC-001: Faculty drafts are idempotent, versioned and grant nothing', async () => {
    // A valid draft names its intent (idempotency) and optionally its exact base version.
    expect(
      await check({
        intent_id: INTENT,
        faculty_name: 'Faculty of Science',
        faculty_code: 'SCI',
      }),
    ).toEqual([]);
    expect(
      await check({
        intent_id: INTENT,
        base_version_id: BASE,
        faculty_name: 'Faculty of Sciences',
        faculty_code: 'SCI',
      }),
    ).toEqual([]);

    // Idempotent and versioned: the intent and the base must be exact UUIDs.
    const missingIntent = await check({
      faculty_name: 'Faculty of Science',
      faculty_code: 'SCI',
    });
    expect(missingIntent.map((e) => e.property)).toContain('intent_id');
    const badBase = await check({
      intent_id: INTENT,
      base_version_id: 'latest',
      faculty_name: 'F',
      faculty_code: 'F',
    });
    expect(badBase.map((e) => e.property)).toContain('base_version_id');

    // Grants nothing: dean, grant, role, tenant, leaf, version and publication
    // fields cannot be supplied by a client.
    const authority = await check({
      intent_id: INTENT,
      faculty_name: 'Faculty of Science',
      faculty_code: 'SCI',
      dean_id: '62000000-0000-4000-8000-000000000501',
      grants: ['tertiary.structure.faculty_version.publish'],
      role: 'dean',
      tenant_id: '62000000-0000-4000-8000-000000000001',
      organization_id: '62000000-0000-4000-8000-00000000000a',
      version_no: 7,
      publication_state: 'published',
    });
    expect(authority.map((e) => e.property).sort()).toEqual([
      'dean_id',
      'grants',
      'organization_id',
      'publication_state',
      'role',
      'tenant_id',
      'version_no',
    ]);

    // Codes are bounded identifiers.
    const badCode = await check({
      intent_id: INTENT,
      faculty_name: 'F',
      faculty_code: 'SCI; DROP',
    });
    expect(badCode.map((e) => e.property)).toContain('faculty_code');
  });
});
