import { NotFoundException } from '@nestjs/common';
import { UpdateExamSessionDto, ExamSessionsQueryDto } from './dto/exams.dto';
import {
  ID,
  adminA,
  adminT2,
  buildWorld,
  tenantAdmin,
} from './exams-cross-school.world.spec-helper';

/**
 * SEC-009 / AZ-002: exam sessions of a sibling school of the SAME tenant.
 * Two schools of one tenant plus a second tenant; the evaluating Prisma double
 * applies the where the service sends, so a missing school predicate shows.
 */
describe('exam sessions — school scope (AZ-002)', () => {
  const patch = (fields: Partial<UpdateExamSessionDto>) =>
    Object.assign(new UpdateExamSessionDto(), fields);

  it('lists only the caller school sessions', async () => {
    const { sessions } = await buildWorld();
    const rows = await sessions.findAllSessions(
      adminA(),
      new ExamSessionsQueryDto(),
    );
    expect(rows.map((r) => r.id)).toEqual([ID.sessionA]);
  });

  it('reads own school session, refuses a sibling school one with 404', async () => {
    const { sessions } = await buildWorld();
    await expect(
      sessions.findOneSession(ID.sessionA, adminA()),
    ).resolves.toMatchObject({
      id: ID.sessionA,
    });
    await expect(
      sessions.findOneSession(ID.sessionB, adminA()),
    ).rejects.toThrow(NotFoundException);
  });

  it('answers a sibling-school id exactly like an unknown id', async () => {
    const { sessions } = await buildWorld();
    const other = await sessions
      .findOneSession(ID.sessionB, adminA())
      .catch((e: unknown) => e);
    const unknown = await sessions
      .findOneSession(ID.unknown, adminA())
      .catch((e: unknown) => e);
    expect(other).toBeInstanceOf(NotFoundException);
    expect(unknown).toBeInstanceOf(NotFoundException);
    expect((other as NotFoundException).getResponse()).toEqual(
      (unknown as NotFoundException).getResponse(),
    );
  });

  it('PATCH of a sibling school session is 404 and the row is unchanged', async () => {
    const { sessions, double } = await buildWorld();
    await expect(
      sessions.updateSession(
        ID.sessionB,
        patch({ name: 'hijacked', status: 'cancelled' }),
        adminA(),
      ),
    ).rejects.toThrow(NotFoundException);
    const row = double.tables.exam_sessions.find((r) => r.id === ID.sessionB);
    expect(row).toMatchObject({
      name: `original-${ID.sessionB}`,
      status: 'draft',
    });
  });

  it('PATCH of an own school session succeeds', async () => {
    const { sessions } = await buildWorld();
    await expect(
      sessions.updateSession(ID.sessionA, patch({ name: 'renamed' }), adminA()),
    ).resolves.toMatchObject({ name: 'renamed' });
  });

  it('statistics of a sibling school session is 404; own school answers', async () => {
    const { sessions } = await buildWorld();
    await expect(sessions.getStatistics(ID.sessionB, adminA())).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      sessions.getStatistics(ID.sessionA, adminA()),
    ).resolves.toEqual({
      totalExams: 1,
      totalCandidates: 1,
      totalInvigilators: 1,
    });
  });

  it('a tenant-wide admin sees both schools', async () => {
    const { sessions } = await buildWorld();
    const rows = await sessions.findAllSessions(
      tenantAdmin(),
      new ExamSessionsQueryDto(),
    );
    expect(rows.map((r) => r.id).sort()).toEqual([ID.sessionA, ID.sessionB]);
  });

  it('a second-tenant principal reaches neither school of tenant 1', async () => {
    const { sessions, double } = await buildWorld();
    for (const id of [ID.sessionA, ID.sessionB]) {
      await expect(sessions.findOneSession(id, adminT2())).rejects.toThrow(
        NotFoundException,
      );
      await expect(
        sessions.updateSession(id, patch({ name: 'x' }), adminT2()),
      ).rejects.toThrow(NotFoundException);
      await expect(sessions.getStatistics(id, adminT2())).rejects.toThrow(
        NotFoundException,
      );
    }
    expect(double.writes).toEqual([]);
  });
});
