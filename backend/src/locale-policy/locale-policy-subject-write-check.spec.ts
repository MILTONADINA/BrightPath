/** J050: a subject supersede re-reads proof and role grant before any write. */
import { LocalePolicySubjectController } from './locale-policy-subject.controller';
import { LocalePolicySubjectService } from './locale-policy-subject.service';
import { LocalePolicySubjectWriteCheck } from './locale-policy-subject-write-check';
import {
  actorInSchool,
  mockPrisma,
  pinToday,
  SCHOOL,
  SUBJECT,
} from './locale-policy-fixtures.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';

pinToday();

const tx = {} as never;
const scope = { tenantId: 't', organizationId: SCHOOL, actorId: 'a' };
const body = {
  intent_id: 'intent-subject-fence-1',
  base_version_no: 1,
  name: 'Maths',
  curriculum_version: '2027',
  effective_from: '2027-01-01',
};

function check(holds: string[], proof: Promise<void> = Promise.resolve()) {
  const fence = { hold: jest.fn().mockReturnValue(proof) };
  const capability = { organizationsWith: jest.fn().mockResolvedValue(holds) };
  return {
    fence,
    capability,
    check: new LocalePolicySubjectWriteCheck(
      fence as never,
      capability as never,
    ),
  };
}

describe('J050 subject supersede writing transaction (LC-009)', () => {
  it('reads the grant with the transaction and refuses with proven no effect when it is gone', async () => {
    const gone = check([]);
    await expect(gone.check.hold(tx, scope, 's')).rejects.toMatchObject({
      status: 403,
      provenNoEffect: true,
    });
    expect(gone.capability.organizationsWith).toHaveBeenCalledWith(
      't',
      'a',
      'academic.subject.write',
      false,
      'BP-ACADEMIC-SUBJECT-001',
      tx,
    );
    await expect(
      check([SCHOOL]).check.hold(tx, scope, 's'),
    ).resolves.toBeUndefined();
  });

  it('runs the check inside the transaction and writes nothing when it refuses', async () => {
    const db = mockPrisma();
    const service = new LocalePolicySubjectService(
      db as unknown as PrismaService,
    );
    const refused = check([], Promise.reject(new Error('proof ran out')));
    const controller = new LocalePolicySubjectController(
      service,
      refused.check,
    );
    const actor = actorInSchool();
    await expect(
      controller.supersede(
        {
          user: { tenant_id: actor.tenantId, sub: actor.actorId },
          organizationScope: actor.scope,
        } as never,
        SUBJECT,
        { organization_id: SCHOOL } as never,
        body as never,
      ),
    ).rejects.toThrow('proof ran out');
    expect(refused.fence.hold).toHaveBeenCalled();
    expect(db.academic_subject_versions.create).not.toHaveBeenCalled();
    expect(db.locale_policy_effect_intents.create).not.toHaveBeenCalled();
  });
});
