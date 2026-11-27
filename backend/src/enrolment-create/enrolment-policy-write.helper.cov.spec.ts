import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  callPublishFunction,
  mapPolicyWriteError,
} from './enrolment-policy-write.helper';
import { policyIntentReused } from './enrolment-policy-helper';

const DTO = { organization_id: 'org-1', intent_id: 'int-1' } as never;

describe('enrolment policy write helper', () => {
  it('runs the publish function with the tenant, school, version, actor and intent', async () => {
    const tx = { $executeRaw: jest.fn().mockResolvedValue(1) };
    await callPublishFunction(tx as never, 'ten-1', DTO, 'ver-1', 'act-1');
    const sql = tx.$executeRaw.mock.calls[0][0] as Prisma.Sql;
    expect(sql.values).toEqual(['ten-1', 'org-1', 'ver-1', 'act-1', 'int-1']);
    expect(sql.sql).toContain('enrolment_prerequisite_policy_publish');
  });

  it('maps a policy-not-publishable database error to a conflict and rethrows anything else', async () => {
    const policy = {
      $executeRaw: jest
        .fn()
        .mockRejectedValue(new Error('enrolment.policy_incomplete')),
    };
    const err = await callPublishFunction(
      policy as never,
      't',
      DTO,
      'v',
      'a',
    ).catch((e) => e);
    expect(err).toBeInstanceOf(ConflictException);
    expect(err.getResponse()).toEqual(
      expect.objectContaining({ code: 'ENROLMENT_POLICY_NOT_PUBLISHABLE' }),
    );

    const other = new Error('connection reset');
    const tx = { $executeRaw: jest.fn().mockRejectedValue(other) };
    await expect(
      callPublishFunction(tx as never, 't', DTO, 'v', 'a'),
    ).rejects.toBe(other);
    const nonError = {
      $executeRaw: jest.fn().mockRejectedValue('string failure'),
    };
    await expect(
      callPublishFunction(nonError as never, 't', DTO, 'v', 'a'),
    ).rejects.toBe('string failure');
  });

  it('maps a unique violation to intent reuse and passes other errors through', () => {
    const unique = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'x',
    });
    expect(mapPolicyWriteError(unique)).toEqual(policyIntentReused());
    const other = new Prisma.PrismaClientKnownRequestError('fk', {
      code: 'P2003',
      clientVersion: 'x',
    });
    expect(mapPolicyWriteError(other)).toBe(other);
    const plain = new Error('x');
    expect(mapPolicyWriteError(plain)).toBe(plain);
  });
});
