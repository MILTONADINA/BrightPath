/**
 * Feature 96 FR-023: a lost race is retried whether PostgreSQL's 40001 or 40P01
 * arrives from a model query (P2034) or from a raw statement (P2010).
 */
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { runEnrollmentSerializableTransaction } from '../enrollments/enrollment-serializable-transaction';
import { runStudentSerializableTransaction } from '../students/student-transaction.helper';

const raw = (originalCode: string) =>
  new Prisma.PrismaClientKnownRequestError(
    `Raw query failed. Code: \`${originalCode}\``,
    {
      code: 'P2010',
      clientVersion: 'test',
      meta: { driverAdapterError: { cause: { originalCode } } },
    },
  );

/** A transaction that fails `failures` times, then runs the work. */
function flaky(error: Error, failures: number) {
  let calls = 0;
  const written: string[] = [];
  const $transaction = jest.fn((work: (tx: unknown) => Promise<unknown>) => {
    calls += 1;
    return calls <= failures ? Promise.reject(error) : work({});
  });
  const work = () => {
    written.push('row');
    return Promise.resolve('done');
  };
  return { prisma: { $transaction } as never, work, written, $transaction };
}

describe.each([
  ['enrollment', runEnrollmentSerializableTransaction],
  ['student', runStudentSerializableTransaction],
])('BP-ENROLMENT-CREATE-001 FR-023: the %s retry', (_name, run) => {
  it.each(['40001', '40P01'])(
    'runs again after a raw-statement %s and writes once',
    async (code) => {
      const t = flaky(raw(code), 2);
      await expect(run(t.prisma, t.work)).resolves.toBe('done');
      expect(t.$transaction).toHaveBeenCalledTimes(3);
      expect(t.written).toEqual(['row']);
    },
  );

  it('answers 409 when the attempts run out, with nothing written', async () => {
    const t = flaky(raw('40001'), 3);
    await expect(run(t.prisma, t.work)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(t.$transaction).toHaveBeenCalledTimes(3);
    expect(t.written).toEqual([]);
  });

  it('does not retry another raw failure', async () => {
    const t = flaky(raw('23505'), 1);
    await expect(run(t.prisma, t.work)).rejects.toMatchObject({
      code: 'P2010',
    });
    expect(t.$transaction).toHaveBeenCalledTimes(1);
  });
});
