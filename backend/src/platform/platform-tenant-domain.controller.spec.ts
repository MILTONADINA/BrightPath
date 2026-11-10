import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PlatformTenantDomainController } from './platform-tenant-domain.controller';
import { IssueTenantDomainClaimDto } from './dto/issue-tenant-domain-claim.dto';

/**
 * feature-36 FR-021 (BP-TENANT-DOMAIN-VERIFY-001). Route-level proof: the claim
 * routes act only on the caller's OWN tenant (a path id of another tenant is
 * 404) and the DTO refuses a malformed domain.
 */
const OWN = '11111111-1111-4111-8111-111111111111';
const OTHER = '55555555-5555-4555-8555-555555555555';
const CLAIM = '66666666-6666-4666-8666-666666666666';

function build() {
  const domains = {
    issue: jest.fn().mockResolvedValue({ id: CLAIM, state: 'PENDING' }),
    verify: jest.fn().mockResolvedValue(null),
    remove: jest.fn().mockResolvedValue(null),
  };
  const controller = new PlatformTenantDomainController(domains as never);
  return { controller, domains };
}

describe('FR-021 BP-TENANT-DOMAIN-VERIFY-001 domain claim route', () => {
  it('FR-021 refuses a path tenant that is not the caller tenant with 404 and no service call', async () => {
    const { controller, domains } = build();
    await expect(
      controller.issue(
        { sub: 'owner-1', tenant_id: OWN } as never,
        OTHER,
        plainToInstance(IssueTenantDomainClaimDto, {
          domain: 'school.example.org',
          intent_id: 'intent-route-domain-0001',
        }),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(domains.issue).not.toHaveBeenCalled();
  });

  it('FR-021 refuses a request with no tenant context', async () => {
    const { controller, domains } = build();
    await expect(
      controller.verify({ sub: 'owner-1' } as never, OWN, CLAIM),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(domains.verify).not.toHaveBeenCalled();
  });

  it('FR-021 answers 404 when the claim is not in the caller tenant', async () => {
    const { controller, domains } = build();
    await expect(
      controller.verify(
        { sub: 'owner-1', tenant_id: OWN } as never,
        OWN,
        CLAIM,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(domains.verify).toHaveBeenCalledWith(OWN, CLAIM);
  });

  it('FR-021 scopes issue to the caller tenant and passes the intent through', async () => {
    const { controller, domains } = build();
    await controller.issue(
      { sub: 'owner-1', tenant_id: OWN } as never,
      OWN,
      plainToInstance(IssueTenantDomainClaimDto, {
        domain: 'school.example.org',
        intent_id: 'intent-route-domain-0002',
      }),
    );
    expect(domains.issue).toHaveBeenCalledWith(OWN, {
      domain: 'school.example.org',
      intentId: 'intent-route-domain-0002',
      actorId: 'owner-1',
    });
  });

  it('FR-021 rejects a malformed intent at the DTO', async () => {
    const dto = plainToInstance(IssueTenantDomainClaimDto, {
      domain: 'school.example.org',
      intent_id: 'short',
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toEqual(['intent_id']);
  });

  it('FR-021 remove answers 404 for a claim outside the caller tenant', async () => {
    const { controller, domains } = build();
    await expect(
      controller.remove(
        { sub: 'owner-1', tenant_id: OWN } as never,
        OWN,
        CLAIM,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(domains.remove).toHaveBeenCalledWith(OWN, CLAIM);
  });
});
