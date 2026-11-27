import {
  BadRequestException,
  NotFoundException,
  UnprocessableEntityException,
  ValidationPipe,
} from '@nestjs/common';
import { ParticipationIndicatorsQueryDto } from './dto/participation.dto';
import { ParticipationIndicatorsController } from './participation-indicators.controller';
import { ParticipationIndicatorsService } from './participation-indicators.service';

/**
 * US-63.1 (BP-BLUEPRINT-0669-AC-001): when a request parameter asks for an
 * engagement quality score, the request is refused and counted as a denied
 * field. The check runs through the route, DTO and service before any read.
 */
describe('US-63.1 a request for a quality field is refused and counted', () => {
  const CLASS = '71000000-0000-4000-8000-000000000001';
  const DEFINITION = '72000000-0000-4000-8000-000000000001';
  const req = {
    user: { sub: 'teacher-1', tenant_id: 'tenant-1' },
    capabilityGrants: {
      'analytics.participation.indicators.read': {
        tenantWide: false,
        organizationIds: ['school-a'],
      },
    },
  } as never;
  const base = {
    classId: CLASS,
    definitionId: DEFINITION,
    from: '2026-11-01T00:00:00.000Z',
    to: '2026-11-08T00:00:00.000Z',
  };

  function build() {
    const store = {
      isStaffAssignedToClass: jest.fn().mockResolvedValue(false),
      collectionAvailability: jest.fn(),
      findDefinition: jest.fn(),
      findClassLearnerIds: jest.fn(),
      readSource: jest.fn(),
      saveIndicatorValue: jest.fn(),
    };
    const service = new ParticipationIndicatorsService(store as never);
    const prisma = {
      class_sections: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ classes: { organization_id: 'school-a' } }),
      },
    };
    const controller = new ParticipationIndicatorsController(
      service,
      prisma as never,
    );
    return { controller, service, store };
  }

  it.each([
    ['quality', ['quality']],
    ['a quality score', ['value', 'quality_score']],
    ['a rank', ['rank', 'value']],
    ['a percentile', ['percentile']],
  ])(
    'US-63.1 refuses %s, counts it and reads nothing',
    async (_label, fields) => {
      const { controller, service, store } = build();
      await expect(
        controller.readIndicators(
          { ...base, fields: fields.join(',') } as never,
          req,
        ),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      expect(service.denials.countFor('participation.indicators.request')).toBe(
        fields.filter((f) => f !== 'value').length,
      );
      expect(store.isStaffAssignedToClass).not.toHaveBeenCalled();
      expect(store.findDefinition).not.toHaveBeenCalled();
      expect(store.saveIndicatorValue).not.toHaveBeenCalled();
    },
  );

  it('US-63.1 carries the registered code and surface in the refusal, not the field values', async () => {
    const { controller } = build();
    const failure = await controller
      .readIndicators({ ...base, fields: 'quality' } as never, req)
      .catch((error: unknown) => error);
    expect((failure as UnprocessableEntityException).getResponse()).toEqual({
      code: 'ANALYTICS.FIELD.DENIED',
      surface: 'participation.indicators.request',
    });
  });

  it('US-63.1 lets an allowlisted field list through to the normal checks', async () => {
    const { controller, service, store } = build();
    await expect(
      controller.readIndicators(
        { ...base, fields: 'value, completeness ,windowStart' } as never,
        req,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(store.isStaffAssignedToClass).toHaveBeenCalledTimes(1);
    expect(service.denials.total()).toBe(0);
  });

  it('US-63.1 accepts the fields parameter in the DTO and still refuses unknown parameters', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const metadata = {
      type: 'query' as const,
      metatype: ParticipationIndicatorsQueryDto,
    };
    await expect(
      pipe.transform({ ...base, fields: 'value' }, metadata),
    ).resolves.toMatchObject({ fields: 'value' });
    await expect(
      pipe.transform({ ...base, quality: 'true' }, metadata),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
