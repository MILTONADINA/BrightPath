import { buildEmploymentReport as f49BuildEmploymentReport } from '../alumni-outcomes/alumni-employment-report.helper';
import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AlumniEmploymentController } from './alumni-employment.controller';
import { AlumniService } from './alumni.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';
import {
  buildConsentWorld,
  ROW_WINDOW,
} from './alumni-consent-fake.spec-helper';
import {
  readDirectoryStatus,
  transitionDirectory,
} from './alumni-directory-state.helper';

describe('AlumniEmploymentController', () => {
  let controller: AlumniEmploymentController;

  const mockAlumniService = {
    addEmployment: jest.fn(),
    updateEmployment: jest.fn(),
    deleteEmployment: jest.fn(),
  };

  const mockReq = (overrides?: Partial<{ tenant_id: string }>) =>
    ({ user: { tenant_id: 'tenant-1', ...overrides } }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AlumniEmploymentController],
      providers: [{ provide: AlumniService, useValue: mockAlumniService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get<AlumniEmploymentController>(
      AlumniEmploymentController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => expect(controller).toBeDefined());

  describe('addEmployment', () => {
    it('should add employment record with alumni_id', async () => {
      mockAlumniService.addEmployment.mockResolvedValue({ id: 'e1' });
      const dto = { company: 'ACME', position: 'Engineer' };
      await controller.addEmployment('alumni-1', dto as any, mockReq());
      expect(mockAlumniService.addEmployment).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ alumni_id: 'alumni-1' }),
      );
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockAlumniService.addEmployment.mockResolvedValue({ id: 'e1' });
      await expect(
        (async () =>
          controller.addEmployment('alumni-1', {} as never, {} as never))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockAlumniService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('updateEmployment', () => {
    it('should update employment record', async () => {
      mockAlumniService.updateEmployment.mockResolvedValue({ id: 'e1' });
      await controller.updateEmployment(
        'e1',
        { position: 'Senior' } as any,
        mockReq(),
      );
      expect(mockAlumniService.updateEmployment).toHaveBeenCalledWith(
        'e1',
        'tenant-1',
        { position: 'Senior' },
      );
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockAlumniService.updateEmployment.mockResolvedValue({ id: 'e1' });
      await expect(
        (async () =>
          controller.updateEmployment('e1', {} as never, {} as never))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockAlumniService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('deleteEmployment', () => {
    it('should delete employment record', async () => {
      mockAlumniService.deleteEmployment.mockResolvedValue({ id: 'e1' });
      await controller.deleteEmployment('e1', mockReq());
      expect(mockAlumniService.deleteEmployment).toHaveBeenCalledWith(
        'e1',
        'tenant-1',
      );
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockAlumniService.deleteEmployment.mockResolvedValue({ id: 'e1' });
      await expect(
        (async () => controller.deleteEmployment('e1', {} as never))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockAlumniService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });
});

describe('BPB-ALUMNI-OUTCOMES-INTERNATIONAL primitive', () => {
  it('BP-BLUEPRINT-0727-AC-001 reports nonresponse distinctly uses the approved denominator and suppresses identifying salary aggregates', () => {
    const cohort = {
      id: 'c-1',
      purpose: 'RESEARCH' as const,
      period_start: new Date('2025-01-01'),
      period_end: new Date('2025-12-31'),
      provenance_ref: 'registrar-export-v3',
      selection_bias_note: 'contactable graduates only',
      row_count: 50,
      member_digest: 'd'.repeat(64),
    };
    const report = f49BuildEmploymentReport(
      cohort,
      {
        employmentGranted: 35,
        employed: 20,
        industries: [
          { key: 'tech', count: 3 },
          { key: 'health', count: 17 },
        ],
      },
      {},
    );
    // The approved denominator is the frozen cohort, not the respondents.
    expect(report.denominator).toBe(50);
    expect(report.categories.map((c) => [c.key, c.count])).toEqual([
      ['EMPLOYED', 20],
      ['NONRESPONSE', 15],
      ['GRANT_ABSENT', 15],
    ]);
    expect(report.nonresponse_is_unemployment).toBe(false);
    expect(report.categories.some((c) => c.key === 'UNEMPLOYED')).toBe(false);
    // A small identifying cell is withheld together with its complement.
    expect(
      report.industries.every((c) => c.suppressed && c.count === null),
    ).toBe(true);
    // No salary aggregate exists to disclose.
    expect(report.salary).toEqual({
      state: 'NOT_MEASURED',
      reason: 'NO_APPROVED_SALARY_COLLECTION',
    });
    expect(() =>
      f49BuildEmploymentReport(
        cohort,
        { employmentGranted: 60, employed: 55, industries: [] },
        {},
      ),
    ).toThrow();
  });
});

/**
 * BPB-ALUMNI-PROFILE-CONSENT (feature 50) D3 anchor (FR-007, FR-011, FR-012).
 * Employment rows written through this controller reach a reader only through
 * the disclosure filter, so the case drives that filter after a real
 * publication against the in-memory Prisma double.
 */
describe('BPB-ALUMNI-PROFILE-CONSENT', () => {
  it('primitive BP-BLUEPRINT-0688-AC-001 denies employment city and country fields that lack their own purpose grants even when the basic profile is discoverable', async () => {
    const { deps, subject, read, grantField } = await buildConsentWorld();
    await transitionDirectory(deps, subject, 'PUBLISHED', {
      intent_id: 'publish',
      expected_version: 0,
      grant: { ...ROW_WINDOW, audience: 'STAFF' },
    });
    expect((await readDirectoryStatus(deps, subject)).discoverable).toBe(true);

    // Discoverable basic profile, no field grant: identity only.
    const basic = await read();
    expect(basic.full_name).toBe('Ama Mensah');
    expect(basic.alumni_employment).toEqual([]);
    expect(basic).not.toHaveProperty('current_city');
    expect(basic).not.toHaveProperty('current_country');
    expect(basic.disclosure).toMatchObject({ granted_fields: [] });

    // A grant for one employment field releases only that field.
    await grantField('OCCUPATION');
    const occupation = await read();
    expect(occupation.alumni_employment).toEqual([
      { job_title: 'Dev', is_current: true },
    ]);
    expect(occupation).not.toHaveProperty('current_city');
    expect(occupation).not.toHaveProperty('current_country');

    // City needs its own grant; country stays denied without one.
    await grantField('CITY');
    const city = await read();
    expect(city.current_city).toBe('Kumasi');
    expect(city).not.toHaveProperty('current_country');
    expect(city.alumni_employment).toEqual([
      { job_title: 'Dev', is_current: true },
    ]);

    // A grant to another audience never releases a field to this one.
    await grantField('COUNTRY', 'SAME_SCHOOL_ALUMNI');
    expect(await read('STAFF')).not.toHaveProperty('current_country');
    const peers = await read('SAME_SCHOOL_ALUMNI');
    expect(peers.current_country).toBe('GH');
    expect(peers).not.toHaveProperty('current_city');
    expect(peers.alumni_employment).toEqual([]);
  });
});
