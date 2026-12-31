/** feature 76 FR-014: the protections of the platform event-type catalogue. */
import * as grants from '../../auth/role-grants/role-grant.resolver';
import { NamedPublicationReview } from '../../platform/catalogue-named-review.helper';
import { decideCatalogueSource } from '../../platform/catalogue-publication-source.helper';
import { operatorActor } from './webhook-event-type-catalogue.controller';

const PERSON = '11111111-1111-4111-8111-111111111111';
const AUTHOR = '22222222-2222-4222-8222-222222222222';

describe('webhook event type catalogue', () => {
  it('admits a live operator grant for this family only', async () => {
    const live = jest
      .spyOn(grants, 'holdsLivePlatformOperator')
      .mockResolvedValueOnce(true);
    const review = new NamedPublicationReview({
      isNamedApprover: jest.fn(),
    } as never);
    await expect(
      review.isPlatformReviewer({} as never, 'webhook_event_types', PERSON),
    ).resolves.toBe(true);
    expect(live).toHaveBeenCalledWith({}, PERSON);
    live.mockRestore();
  });

  it('has no reviewer for any other platform family', async () => {
    const review = new NamedPublicationReview({
      isNamedApprover: jest.fn(),
    } as never);
    const tx = {} as never;
    await expect(
      review.isPlatformReviewer(tx, 'exchange_connections', PERSON),
    ).resolves.toBe(false);
  });

  it('refuses to revoke a source that is already published', async () => {
    const body = {
      authorId: AUTHOR,
      projection: { family: 'webhook_event_types', eventType: 'a.b' },
    };
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw: jest.fn((sql: { text: string }) =>
        Promise.resolve(
          sql.text.includes('SELECT body FROM')
            ? [{ body }]
            : sql.text.includes('AS published_source')
              ? [{ published_source: 'publication' }]
              : [{ decision: 'reviewed', actor_id: PERSON }],
        ),
      ),
    };
    const review = {
      isPlatformReviewer: jest.fn().mockResolvedValue(true),
      isNamedApprover: jest.fn(),
    };
    await expect(
      decideCatalogueSource(
        tx as never,
        {
          family: 'webhook_event_types',
          sourceRef: 'a.b',
          sourceVersion: 1,
          actorId: PERSON,
          tenantId: null,
          decision: 'revoked',
          reviewRef: 'ref',
          reason: 'reason',
        },
        review,
        new Date(),
      ),
    ).rejects.toMatchObject({
      response: { code: 'CATALOGUE_PUBLISHED_SOURCE_NOT_REVOCABLE' },
    });
    expect(tx.$queryRaw).toHaveBeenCalledTimes(3);
  });

  it('refuses a tenant-bound session and an impersonation', () => {
    expect(() =>
      operatorActor({ user: { sub: PERSON, tenant_id: 'tenant' } }),
    ).toThrow('Not permitted');
    expect(() =>
      operatorActor({ user: { sub: PERSON, actorSub: AUTHOR } }),
    ).toThrow('impersonating');
    expect(operatorActor({ user: { sub: PERSON } })).toBe(PERSON);
  });
});
