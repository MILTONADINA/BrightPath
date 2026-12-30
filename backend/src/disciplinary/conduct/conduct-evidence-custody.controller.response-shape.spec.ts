import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { ConductEvidenceCustodyController } from './conduct-evidence-custody.controller';
import { ConductEvidenceChainService } from './conduct-evidence-chain.service';
import { ConductEvidenceCustodyService } from './conduct-evidence-custody.service';
import { ConductEvidenceDisclosureService } from './conduct-evidence-disclosure.service';
import {
  ACTOR,
  conductWorld,
  INCIDENT,
  SCHOOL,
  shapeUuid as uuid,
  TENANT,
} from './conduct-shape-db.spec-helper';

/** INV-CONTRACT-023: evidence routes publish what their services return. */
const DIGEST = 'a'.repeat(64);
const route = (handler: string, body: unknown) =>
  routeResponseMismatches(ConductEvidenceCustodyController, handler, body);

describe('INV-CONTRACT-023 evidence custody responses match their published DTOs', () => {
  it('register and replay, disclose, custody append and replay, chain reads', async () => {
    const db = conductWorld();
    db.seed('conduct_purpose_grants', {
      tenant_id: TENANT,
      principal_id: ACTOR,
      organization_id: SCHOOL,
      partition: 'protected_evidence',
      expires_at: null,
    });
    const prisma = db.client();
    const custody = new ConductEvidenceCustodyService(prisma);
    const chain = new ConductEvidenceChainService(prisma);
    const disclosure = new ConductEvidenceDisclosureService(prisma);
    const registration = {
      intent_id: uuid(1),
      reference_type: 'document' as const,
      object_digest: DIGEST,
    };
    const registered = await custody.register(
      TENANT,
      ACTOR,
      INCIDENT,
      registration,
    );
    const registerReplay = await custody.register(
      TENANT,
      ACTOR,
      INCIDENT,
      registration,
    );
    const disclosed = await disclosure.disclose(
      TENANT,
      ACTOR,
      registered.id,
      DIGEST,
    );
    const intact = await chain.readCustody(TENANT, ACTOR, registered.id);
    const change = {
      intent_id: uuid(2),
      kind: 'quarantined' as const,
      object_digest: DIGEST,
    };
    const appended = await chain.appendCustody(
      TENANT,
      ACTOR,
      registered.id,
      change,
    );
    const appendReplay = await chain.appendCustody(
      TENANT,
      ACTOR,
      registered.id,
      change,
    );
    db.rows('conduct_custody_events')[0].chain_digest = 'tampered';
    const broken = await chain.readCustody(TENANT, ACTOR, registered.id);
    expect(registerReplay.replayed).toBe(true);
    expect(appendReplay.replayed).toBe(true);
    expect(intact.broken_at).toBeNull();
    expect(broken.broken_at).toBe(1);
    expect([
      route('register', registered),
      route('register', registerReplay),
      route('disclose', disclosed),
      route('appendCustody', appended),
      route('appendCustody', appendReplay),
      route('custody', intact),
      route('custody', broken),
    ]).toEqual([[], [], [], [], [], [], []]);
  });
});
