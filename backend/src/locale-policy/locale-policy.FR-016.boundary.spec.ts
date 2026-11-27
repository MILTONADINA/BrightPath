import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../common/errors/error-codes';
import { SAFEGUARDING_DOMAINS } from '../common/graph-locale-policy-policy-helper';
import type { PrismaService } from '../prisma/prisma.service';
import { mockPrisma, TENANT } from './locale-policy-fixtures.spec-helper';
import {
  LocalePolicySafeguardingBoundaryGuard,
  SafeguardingDomains,
} from './locale-policy-safeguarding-boundary.guard';

function handlerWith(...domains: string[]) {
  class Ctl {
    @SafeguardingDomains(...domains)
    read() {
      return undefined;
    }
  }
  return Ctl;
}

function run(domains: string[], user: object | undefined) {
  const Ctl = handlerWith(...domains);
  const db = mockPrisma();
  const guard = new LocalePolicySafeguardingBoundaryGuard(
    new Reflector(),
    db as unknown as PrismaService,
  );
  const context = {
    getHandler: () => Ctl.prototype.read,
    getClass: () => Ctl,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
  return { db, result: guard.canActivate(context) };
}

describe('BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 FR-016 no automated punitive inference', () => {
  it('BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 FR-016: every declared domain is admitted alone and nothing is audited', async () => {
    expect(Array.from(SAFEGUARDING_DOMAINS).length).toBeGreaterThan(0);
    for (const domain of SAFEGUARDING_DOMAINS) {
      const { db, result } = run([domain], { tenant_id: TENANT });
      await expect(result).resolves.toBe(true);
      expect(db.audit_logs.create).not.toHaveBeenCalled();
    }
  });

  it('BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 FR-016: every pairing of two domains (transport, counselling, conduct included) is refused with the cross-domain code', async () => {
    expect(Array.from(SAFEGUARDING_DOMAINS).length).toBeGreaterThan(0);
    for (const a of SAFEGUARDING_DOMAINS) {
      for (const b of SAFEGUARDING_DOMAINS) {
        if (a === b) continue;
        const { db, result } = run([a, b], { tenant_id: TENANT, sub: 'u-1' });
        const err = await result.catch((e: unknown) => e);
        expect(err).toBeInstanceOf(ForbiddenException);
        expect((err as ForbiddenException).getResponse()).toMatchObject({
          code: ErrorCode.LOCALE_SAFEGUARDING_CROSS_DOMAIN,
        });
        const data = db.audit_logs.create.mock.calls[0][0].data;
        expect(data.action).toBe('safeguarding.cross_domain.denied');
        expect(data.changes).toEqual({ domain_count: 2 });
        expect(JSON.stringify(data)).not.toContain('u-1');
      }
    }
  });

  it('BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 FR-016: an undeclared or unknown domain gets no implicit admission', async () => {
    await expect(run([], { tenant_id: TENANT }).result).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(
      run(['dangerousness'], { tenant_id: TENANT }).result,
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 FR-016: a denial without a tenant is still refused and writes no audit row', async () => {
    const { db, result } = run(['conduct', 'counselling'], undefined);
    await expect(result).rejects.toBeInstanceOf(ForbiddenException);
    expect(db.audit_logs.create).not.toHaveBeenCalled();
  });
});
