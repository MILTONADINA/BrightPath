import { ForbiddenException } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { DomainClaimController } from './domain-claim.controller';
import { SlugClaimController } from './slug-claim.controller';

const TENANT = '33333333-3333-4333-8333-333333333333';
const CLAIM = '55555555-5555-4555-8555-555555555555';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const req = (tenant: string | null = TENANT) =>
  ({ user: { sub: ACTOR, tenant_id: tenant } }) as never;

describe('claim controllers', () => {
  const authority = { assertGranted: jest.fn() };
  beforeEach(() => jest.clearAllMocks());

  describe('DomainClaimController', () => {
    const domains = {
      request: jest.fn().mockResolvedValue({ id: 'r' }),
      verify: jest.fn().mockResolvedValue({ id: 'v' }),
      rotate: jest.fn().mockResolvedValue({ id: 'ro' }),
      remove: jest.fn().mockResolvedValue({ id: 'rm' }),
    };
    const c = new DomainClaimController(authority as never, domains as never);

    it('checks the capability then delegates with the caller as actor and the caller tenant', async () => {
      const dto = { intent_id: 'i' } as never;
      expect(
        await c.request(
          TENANT,
          { domain: 'a.example.org', intent_id: 'i' } as never,
          req(),
        ),
      ).toEqual({ id: 'r' });
      expect(await c.verify(TENANT, CLAIM, dto, req())).toEqual({ id: 'v' });
      expect(await c.rotate(TENANT, CLAIM, dto, req())).toEqual({ id: 'ro' });
      expect(await c.remove(TENANT, CLAIM, dto, req())).toEqual({ id: 'rm' });
      expect(authority.assertGranted).toHaveBeenCalledTimes(4);
      expect(authority.assertGranted).toHaveBeenCalledWith(
        ACTOR,
        'tenant.domain.claim',
        req(),
      );
      expect(domains.verify).toHaveBeenCalledWith(TENANT, CLAIM, ACTOR, dto);
      expect(domains.rotate).toHaveBeenCalledWith(TENANT, CLAIM, ACTOR, dto);
      expect(domains.remove).toHaveBeenCalledWith(TENANT, CLAIM, ACTOR, dto);
    });

    it('refuses another tenant before the capability check or any service call', async () => {
      const err = await c
        .verify(
          '44444444-4444-4444-8444-444444444444',
          CLAIM,
          {} as never,
          req(),
        )
        .catch((e) => e);
      expect(err).toBeInstanceOf(DomainException);
      expect(err.code).toBe(ErrorCode.TENANT_NOT_FOUND);
      expect(authority.assertGranted).not.toHaveBeenCalled();
      await expect(
        c.remove(TENANT, CLAIM, {} as never, req(null)),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('SlugClaimController', () => {
    const slugs = {
      reserve: jest.fn().mockResolvedValue({ id: 'r' }),
      confirm: jest.fn().mockResolvedValue({ id: 'c' }),
      release: jest.fn().mockResolvedValue({ id: 'rl' }),
    };
    const c = new SlugClaimController(authority as never, slugs as never);

    it('checks the slug capability then delegates', async () => {
      const dto = { intent_id: 'i' } as never;
      expect(
        await c.reserve(
          TENANT,
          { slug: 'green', intent_id: 'i' } as never,
          req(),
        ),
      ).toEqual({ id: 'r' });
      expect(await c.confirm(TENANT, CLAIM, dto, req())).toEqual({ id: 'c' });
      expect(await c.release(TENANT, CLAIM, dto, req())).toEqual({ id: 'rl' });
      expect(authority.assertGranted).toHaveBeenCalledWith(
        ACTOR,
        'tenant.slug.claim',
        req(),
      );
      expect(slugs.confirm).toHaveBeenCalledWith(TENANT, CLAIM, ACTOR, dto);
      expect(slugs.release).toHaveBeenCalledWith(TENANT, CLAIM, ACTOR, dto);
    });

    it('refuses a path tenant that is not the caller tenant', async () => {
      const err = await c
        .release(
          '44444444-4444-4444-8444-444444444444',
          CLAIM,
          {} as never,
          req(),
        )
        .catch((e) => e);
      expect(err.code).toBe(ErrorCode.TENANT_NOT_FOUND);
      expect(slugs.release).not.toHaveBeenCalled();
    });
  });
});
