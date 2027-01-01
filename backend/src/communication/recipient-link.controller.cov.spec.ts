import { ForbiddenException } from '@nestjs/common';
import { RecipientLinkController } from './recipient-link.controller';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const scope = { tenantWide: false, organizationIds: ['org-1'] };

function setup() {
  const links = {
    establish: jest.fn().mockResolvedValue({ id: 'l1' }),
    change: jest.fn().mockResolvedValue({ id: 'l1', state: 'revoked' }),
    assertLearnerInScope: jest.fn().mockResolvedValue(undefined),
    isDispatchable: jest.fn().mockResolvedValue(true),
  };
  const controller = new RecipientLinkController(links as never);
  const req = (over: Record<string, unknown> = {}) =>
    ({
      user: { tenant_id: TENANT, sub: ACTOR },
      organizationScope: scope,
      ...over,
    }) as never;
  return { links, controller, req };
}

describe('RecipientLinkController', () => {
  it('change passes tenant, actor, scope and id to the service', async () => {
    const { links, controller, req } = setup();
    const dto = { state: 'revoked', organization_id: 'org-1' } as never;
    await expect(controller.change('link-1', dto, req())).resolves.toEqual({
      id: 'l1',
      state: 'revoked',
    });
    expect(links.change).toHaveBeenCalledWith(
      TENANT,
      ACTOR,
      scope,
      'link-1',
      dto,
      null,
    );
  });

  it('dispatchable checks learner scope then relationship', async () => {
    const { links, controller, req } = setup();
    const query = {
      learner_ref: 'L',
      person_ref: 'P',
      purpose: 'guardian_messaging',
    } as never;
    await expect(controller.dispatchable(query, req())).resolves.toEqual({
      dispatchable: true,
    });
    expect(links.assertLearnerInScope).toHaveBeenCalledWith(TENANT, 'L', scope);
    expect(links.isDispatchable).toHaveBeenCalledWith(
      TENANT,
      'L',
      'P',
      'guardian_messaging',
    );
  });

  it('rejects when the organization scope is unavailable', async () => {
    const { links, controller, req } = setup();
    const query = { learner_ref: 'L', person_ref: 'P', purpose: 'x' } as never;
    await expect(
      controller.dispatchable(query, req({ organizationScope: undefined })),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(links.isDispatchable).not.toHaveBeenCalled();
  });
});
