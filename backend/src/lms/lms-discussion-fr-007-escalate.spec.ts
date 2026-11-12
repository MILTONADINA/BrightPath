import { LmsDiscussionSafeguardingService } from './lms-discussion-safeguarding.service';
import {
  MemoryDb,
  MemoryPort,
  actorOf,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';

describe('BPB-LMS-DISCUSSION-UNLOCKING FR-007 safeguarding escalation (BP-BLUEPRINT-0661-ESCALATE-AC-001)', () => {
  const author = uuid();
  const lead = uuid();
  let db: MemoryDb;
  let port: MemoryPort;
  let service: LmsDiscussionSafeguardingService;
  let reply: string;

  beforeEach(() => {
    db = new MemoryDb();
    port = new MemoryPort();
    port.audience = new Set([author, lead]);
    service = new LmsDiscussionSafeguardingService(db.engine(), port);
    reply = port.seed(author, port.seed(lead));
  });

  const dto = (over: Record<string, unknown> = {}) => ({
    intent_id: uuid(),
    base_version: 1,
    reason: 'disclosure of harm',
    safeguarding_note: 'learner disclosed ...',
    ...over,
  });

  it('FR-007 returns only an opaque case id; detail lives only in the sealed partition', async () => {
    const body = dto();
    const result = await service.escalate(actorOf(lead), reply, body);
    expect(Object.keys(result).sort()).toEqual(['case_id', 'transition_id']);
    expect(await service.escalate(actorOf(lead), reply, body)).toEqual(result);
    const ordinary = db.tables.lms_discussion_transitions;
    expect(ordinary).toHaveLength(1);
    expect(ordinary[0]).toMatchObject({
      operation: 'escalate',
      reason: null,
      evidence_ref: null,
    });
    expect(JSON.stringify(ordinary[0])).not.toContain('disclosed');
    const sealed = db.tables.lms_safeguarding_evidence;
    expect(sealed).toHaveLength(1);
    expect(sealed[0]).toMatchObject({
      id: result.case_id,
      reason: 'disclosure of harm',
      contribution_version: 1,
    });
  });

  it('FR-007 a stale or out-of-audience escalation writes nothing', async () => {
    expect(
      await codeOf(
        service.escalate(actorOf(lead), reply, dto({ base_version: 2 })),
      ),
    ).toBe('LMS.MODERATION.STALE_VERSION');
    port.audience.delete(lead);
    expect(await codeOf(service.escalate(actorOf(lead), reply, dto()))).toBe(
      'LMS.DISCUSSION.AUDIENCE_DENIED',
    );
    expect(db.count('lms_safeguarding_evidence')).toBe(0);
    expect(db.count('lms_discussion_transitions')).toBe(0);
  });
});
