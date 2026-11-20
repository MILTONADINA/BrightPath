import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { FullPlatformCoverageController } from './full-platform-coverage.controller';
import {
  FULL_PLATFORM_COVERAGE_REGISTER_PROVIDER,
  FullPlatformCoverageService,
} from './full-platform-coverage.service';
import {
  FullPlatformCoverageCensusQueryDto,
  FullPlatformCoverageFamilyParamDto,
} from './dto/full-platform-coverage.dto';
import { ACTIVE_RELEASE_PROFILE_PROVIDER } from '../common/active-release-profile';
import { ROLES_KEY } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { DomainException } from '../common/errors/domain.exception';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

describe('feature 61 FR-007 coverage operations', () => {
  let controller: FullPlatformCoverageController;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      controllers: [FullPlatformCoverageController],
      providers: [
        FullPlatformCoverageService,
        ACTIVE_RELEASE_PROFILE_PROVIDER,
        FULL_PLATFORM_COVERAGE_REGISTER_PROVIDER,
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FullPlatformCoverageController);
  });

  it('BP-BLUEPRINT-0766-001 BP-BLUEPRINT-0767-001 FR-007: both operations are platform-operator only (no tenant, school or group-root role)', () => {
    expect(
      Reflect.getMetadata(ROLES_KEY, FullPlatformCoverageController),
    ).toEqual(['platform_admin']);
    for (const name of ['census', 'family']) {
      const handler = (
        FullPlatformCoverageController.prototype as unknown as Record<
          string,
          object
        >
      )[name];
      expect(Reflect.getMetadata(ROLES_KEY, handler)).toBeUndefined();
    }
  });

  it('BP-BLUEPRINT-0766-001 BP-BLUEPRINT-0767-001 FR-007: a caller cannot choose the profile, tenant or country', async () => {
    for (const forged of [
      { profileId: 'PILOT' },
      { tenantId: 't-1' },
      { country: 'KE' },
    ]) {
      await expect(
        pipe.transform(forged, {
          type: 'query',
          metatype: FullPlatformCoverageCensusQueryDto,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    await expect(
      pipe.transform(
        { limit: '101' },
        { type: 'query', metatype: FullPlatformCoverageCensusQueryDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      pipe.transform(
        { familyId: 'bp-tertiary;drop' },
        { type: 'param', metatype: FullPlatformCoverageFamilyParamDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('BP-BLUEPRINT-0766-001 BP-BLUEPRINT-0767-001 FR-007: census page is bounded, OPEN and stamped; unknown family is a 404, never a created row', () => {
    const page = controller.census({ limit: 100 });
    expect(page.gate).toBe('OPEN');
    expect(page.openReasons.length).toBe(100);
    expect(page.page.next).toBe('100');
    expect(page.registerDigest).toMatch(/^[0-9a-f]{64}$/);
    expect(Number.isNaN(Date.parse(page.evaluatedAt))).toBe(false);
    expect(controller.family({ familyId: 'BP-TERTIARY' }).state).toBe(
      'LATER_TRANCHE',
    );
    try {
      controller.family({ familyId: 'BP-NOT-A-FAMILY' });
      throw new Error('created');
    } catch (e) {
      expect(e).toBeInstanceOf(DomainException);
      expect((e as DomainException).getStatus()).toBe(404);
    }
  });
});
