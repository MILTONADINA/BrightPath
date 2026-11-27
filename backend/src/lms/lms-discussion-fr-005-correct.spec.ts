import { LmsDiscussionCorrectService } from './lms-discussion-correct.service';
import {
  MemoryDb,
  MemoryPort,
  actorOf,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';

describe('BPB-LMS-DISCUSSION-UNLOCKING FR-005 author correction (BP-BLUEPRINT-0661-CORRECT-AC-001)', () => {
  const author = uuid();
  const other = uuid();
  let db: MemoryDb;
  let port: MemoryPort;
  let service: LmsDiscussionCorrectService;
  let reply: string;

  beforeEach(() => {
    db = new MemoryDb();
    port = new MemoryPort();
    port.audience = new Set([author, other]);
    service = new LmsDiscussionCorrectService(db.engine(), port);
    reply = port.seed(author, port.seed(other));
  });

  const dto = (over: Record<string, unknown> = {}) => ({
    intent_id: uuid(),
    base_version: 1,
    reason: 'typo',
    body: 'fixed text',
    ...over,
  });

  it('FR-005 appends a new version and keeps the original body (lineage)', async () => {
    const body = dto();
    const first = await service.correct(actorOf(author), reply, body);
    expect(await service.correct(actorOf(author), reply, body)).toEqual(first);
    expect(first).toMatchObject({
      operation: 'correct',
      base_version: 1,
      result_version: 2,
    });
    expect(db.tables.lms_discussion_corrections).toEqual([
      expect.objectContaining({
        contribution_id: reply,
        version: 2,
        supersedes_version: 1,
        body: 'fixed text',
      }),
    ]);
    expect(port.posts.get(reply)?.body).toBe('text');
    await service.correct(
      actorOf(author),
      reply,
      dto({ base_version: 2, body: 'again' }),
    );
    expect(db.count('lms_discussion_corrections')).toBe(2);
  });

  it('FR-005 only the author may correct, and a stale version or hostile text changes nothing', async () => {
    expect(await codeOf(service.correct(actorOf(other), reply, dto()))).toBe(
      'LMS.DISCUSSION.NOT_AUTHOR',
    );
    expect(
      await codeOf(
        service.correct(actorOf(author), reply, dto({ base_version: 2 })),
      ),
    ).toBe('LMS.MODERATION.STALE_VERSION');
    expect(
      await codeOf(
        service.correct(
          actorOf(author),
          reply,
          dto({ body: '<script>x</script>' }),
        ),
      ),
    ).toBe('LMS.DISCUSSION.CONTENT_REJECTED');
    expect(db.count('lms_discussion_transitions')).toBe(0);
  });
});
