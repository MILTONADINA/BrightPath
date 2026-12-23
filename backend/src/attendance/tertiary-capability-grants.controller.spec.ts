import { GUARDS_METADATA } from '@nestjs/common/constants';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AttendanceNamedApprovers } from '../tertiary-attendance/tertiary-attendance-policy.helper';
import { SchoolNamedAttendanceApprovers } from '../tertiary-attendance/school-named-attendance-approvers';
import {
  TertiaryGrantCapabilityDto,
  TertiaryRevokeCapabilityDto,
} from './dto/tertiary-capability-grant.dto';
import { TertiaryAttendanceDecisionPageQueryDto } from './dto/tertiary-attendance-decisions.dto';
import { TertiaryAttendanceDecisionsModule } from './tertiary-attendance-decisions.module';
import { TertiaryCapabilityGrantsController } from './tertiary-capability-grants.controller';
import { TertiaryLifecycleRuntimeGuard } from './tertiary-lifecycle-runtime.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { TertiaryGrantLifecycleService } from './tertiary-grant-lifecycle.service';
import { FakeApprovers } from './tertiary-lifecycle-fake.spec-helper';

jest.mock('./tertiary-attendance-decisions.helper', () => ({
  ...jest.requireActual('./tertiary-attendance-decisions.helper'),
  resolveTertiaryActor: jest.fn().mockResolvedValue('actor'),
}));

const invalid = async (type: new () => object, body: object) =>
  (await validate(plainToInstance(type, body), { whitelist: true }))
    .map((error) => error.property)
    .sort();

describe('SL-GRANT routes', () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
  });

  it('J147 delegates each route with the server-resolved actor', async () => {
    const prisma = asPrisma({});
    const service = new TertiaryGrantLifecycleService(
      prisma,
      new FakeApprovers(new Set()),
    );
    jest.spyOn(service, 'list').mockImplementation(jest.fn());
    jest.spyOn(service, 'grant').mockImplementation(jest.fn());
    jest.spyOn(service, 'revoke').mockImplementation(jest.fn());
    const controller = new TertiaryCapabilityGrantsController(prisma, service);
    const req: RoleScopedRequest = { user: { sub: '' } };
    await controller.list(req, {});
    await controller.grant(req, {} as TertiaryGrantCapabilityDto);
    await controller.revoke(req, 'g', {} as TertiaryRevokeCapabilityDto);
    expect(service.list).toHaveBeenCalledWith('actor', {});
    expect(service.grant).toHaveBeenCalledWith('actor', {});
    expect(service.revoke).toHaveBeenCalledWith('actor', 'g', {});
  });

  it('J147 a release runtime refuses before authentication or validation', () => {
    const [first] = Reflect.getMetadata(
      GUARDS_METADATA,
      TertiaryCapabilityGrantsController,
    ) as unknown[];
    expect(first).toBe(TertiaryLifecycleRuntimeGuard);
    const guard = new TertiaryLifecycleRuntimeGuard();
    for (const label of [
      { NODE_ENV: 'production' },
      { NODE_ENV: undefined },
      { NODE_ENV: 'test', VERCEL_ENV: 'preview' },
      { NODE_ENV: 'development', VERCEL: '1' },
    ]) {
      process.env = { ...env, VERCEL: undefined, VERCEL_ENV: undefined };
      Object.assign(process.env, label);
      if (label.NODE_ENV === undefined) delete process.env.NODE_ENV;
      expect(() => guard.canActivate()).toThrow('not authorized');
    }
    process.env = { ...env, NODE_ENV: 'test' };
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    expect(guard.canActivate()).toBe(true);
  });

  it('J147 the module binds the school-named check, which refuses everyone without a grant', async () => {
    const providers = Reflect.getMetadata(
      'providers',
      TertiaryAttendanceDecisionsModule,
    ) as Array<{ provide?: unknown; useClass?: new () => unknown }>;
    const bound = providers.find((p) => p.provide === AttendanceNamedApprovers);
    expect(bound?.useClass).toBe(SchoolNamedAttendanceApprovers);
    // Built without the grant adapter it names nobody.
    const approvers = new bound!.useClass!() as AttendanceNamedApprovers;
    await expect(
      approvers.isNamedApprover(
        's',
        'tertiary_attendance_capability_grant',
        'p',
      ),
    ).resolves.toBe(false);
  });

  it('J147 DTOs refuse an unknown capability, a zoneless end, a blank reason and a page above 100', async () => {
    await expect(
      invalid(TertiaryGrantCapabilityDto, {
        intent_id: 'x',
        user_id: 'y',
        capability: 'tertiary.everything',
        expires_at: '2027-01-01T00:00:00',
        reason: '  ',
      }),
    ).resolves.toEqual([
      'capability',
      'expires_at',
      'intent_id',
      'reason',
      'user_id',
    ]);
    await expect(
      invalid(TertiaryRevokeCapabilityDto, {
        intent_id: '77777777-7777-4777-8777-777777777777',
        reason: '',
      }),
    ).resolves.toEqual(['reason']);
    await expect(
      invalid(TertiaryAttendanceDecisionPageQueryDto, { limit: 101 }),
    ).resolves.toEqual(['limit']);
  });
});
