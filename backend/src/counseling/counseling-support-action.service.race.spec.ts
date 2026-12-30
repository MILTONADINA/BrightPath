import { intentConflict } from './counseling-case-notes.helper';
import { Prisma } from '@prisma/client';
import { CounselingSupportActionService } from './counseling-support-action.service';

const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });
const actor = { tenantId: 't1', actorId: 'a1' };
const dto = {
  intent_id: 'i1',
  recipient_principal_id: 'r1',
  referral_id: 'ref1',
  text: 'x',
} as never;

describe('CounselingSupportActionService.share concurrency', () => {
  const service = new CounselingSupportActionService(
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );
  const writeShare = jest.spyOn(
    service as never,
    'writeShare' as never,
  ) as unknown as jest.Mock;
  beforeEach(() => writeShare.mockReset());

  it('returns the first write when there is no race', async () => {
    writeShare.mockResolvedValue('shared');
    await expect(service.share(actor, 'c1', dto)).resolves.toBe('shared');
    expect(writeShare).toHaveBeenCalledTimes(1);
  });

  it('replays the winner after a unique violation', async () => {
    writeShare.mockRejectedValueOnce(unique()).mockResolvedValueOnce('winner');
    await expect(service.share(actor, 'c1', dto)).resolves.toBe('winner');
    expect(writeShare).toHaveBeenCalledTimes(2);
  });

  it('refuses a different request that loses the race twice', async () => {
    writeShare.mockRejectedValue(unique());
    await expect(service.share(actor, 'c1', dto)).rejects.toMatchObject({
      message: intentConflict().message,
    });
  });

  it('surfaces a non-unique error from the retry unchanged', async () => {
    const boom = new Error('db down');
    writeShare.mockRejectedValueOnce(unique()).mockRejectedValueOnce(boom);
    await expect(service.share(actor, 'c1', dto)).rejects.toBe(boom);
  });

  it('does not retry a non-unique first failure', async () => {
    const boom = new Error('db down');
    writeShare.mockRejectedValue(boom);
    await expect(service.share(actor, 'c1', dto)).rejects.toBe(boom);
    expect(writeShare).toHaveBeenCalledTimes(1);
  });
});
