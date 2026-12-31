/**
 * INV-CONTRACT-023: the three draft routes publish exactly the view the drafts
 * service answers, and never the stored content or request digest.
 */
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { OperatorDraftsController } from './operator-drafts.controller';
import { OperatorDraftsService } from './operator-drafts.service';
import { releaseManifestDraft } from './operator-draft.helper';
import { built } from '../auth/role-grants/authority-source.di.spec-helper';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { PrismaService } from '../prisma/prisma.service';

const stored = {
  id: '11111111-1111-4111-8111-111111111111',
  kind: 'RELEASE_MANIFEST',
  content_digest: 'a'.repeat(64),
  request_digest: 'b'.repeat(64),
  created_at: new Date('2026-12-22T12:00:00Z'),
};

describe('INV-CONTRACT-023 operator draft response matches its published DTO', () => {
  it.each(['submitLocaleEvidence', 'draftSignalInventory', 'draftManifest'])(
    '%s',
    async (route) => {
      const service = await built(
        OperatorDraftsService,
        {
          provide: AuthoritySourceResolver,
          useValue: { requireOperatorAtEffect: () => Promise.resolve() },
        },
        {
          provide: PrismaService,
          useValue: {
            platform_operator_drafts: {
              findUnique: () => Promise.resolve(null),
            },
            $transaction: () => Promise.resolve(stored),
          },
        },
      );
      const body = await service.submit(
        'actor-1',
        releaseManifestDraft('{}'),
        'intent-1',
      );
      // The service replays by request digest, so a fresh write is mapped.
      expect(Object.keys(body)).toEqual([
        'id',
        'kind',
        'content_digest',
        'created_at',
      ]);
      expect(
        routeResponseMismatches(OperatorDraftsController, route, body),
      ).toEqual([]);
    },
  );
});
