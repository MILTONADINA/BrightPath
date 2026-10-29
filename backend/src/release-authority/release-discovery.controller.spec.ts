import { RequestMethod, ValidationPipe } from '@nestjs/common';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { RolesGuard } from '../auth/roles.guard';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReleaseDiscoveryQueryDto } from './dto/release-discovery.dto';
import { ReleaseDiscoveryController } from './release-discovery.controller';
import type { ReleaseDiscoveryService } from './release-discovery.service';
import type { ReleaseDecision } from './release-envelope.types';
import { double } from '../../test/support/test-double';

/** INV-AUTHZ-033: the discovery route, its guards and its validated query. */
describe('ReleaseDiscoveryController (INV-AUTHZ-033)', () => {
  const handler = ReleaseDiscoveryController.prototype.discover;

  it('is an authenticated GET release/discovery for any role', () => {
    expect(Reflect.getMetadata(PATH_METADATA, ReleaseDiscoveryController)).toBe(
      'release',
    );
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe('discovery');
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(
      RequestMethod.GET,
    );
    expect(
      Reflect.getMetadata(GUARDS_METADATA, ReleaseDiscoveryController),
    ).toEqual([SupabaseGuard, RolesGuard]);
    expect(Reflect.getMetadata(SKIP_ROLES_KEY, handler)).toBe(true);
  });

  it('passes only the validated query and the guard admission to the service', async () => {
    const response = { success: true } as never;
    const discover = jest.fn().mockResolvedValue(response);
    const controller = new ReleaseDiscoveryController(
      double<ReleaseDiscoveryService>({
        discover,
      }),
    );
    const admission: ReleaseDecision = {
      admitted: false,
      reason: 'ACTIVATION_LOCKED',
    };
    const query = new ReleaseDiscoveryQueryDto();

    await expect(
      controller.discover(query, { releaseAdmission: admission }),
    ).resolves.toBe(response);
    expect(discover).toHaveBeenCalledWith(query, admission);
  });

  describe('query validation', () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const validate = (value: Record<string, unknown>) =>
      pipe.transform(value, {
        type: 'query',
        metatype: ReleaseDiscoveryQueryDto,
      });

    it('defaults and coerces the page size', async () => {
      await expect(validate({})).resolves.toEqual(
        expect.objectContaining({ limit: 100 }),
      );
      await expect(validate({ limit: '25' })).resolves.toEqual(
        expect.objectContaining({ limit: 25 }),
      );
    });

    it.each([
      ['a zero page', { limit: '0' }],
      ['a page above 100', { limit: '101' }],
      ['a non-numeric page', { limit: 'all' }],
      ['a cursor outside base64url', { cursor: 'a/b+c=' }],
      ['an overlong cursor', { cursor: 'a'.repeat(257) }],
      ['a caller-chosen profile', { profile: 'everything' }],
      ['a caller-chosen cohort', { cohort: 'first-school' }],
    ])('rejects %s', async (_label, value) => {
      await expect(validate(value)).rejects.toThrow();
    });
  });
});
