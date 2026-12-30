import { JobDrainService } from '../queues/job-drain.service';
import { dispatchExternalDeliveryOnce } from '../queues/job-external-effect.helper';
import { PrismaService } from '../prisma/prisma.service';

// These existing paths have no installed ADR-007 principal/handler binding.
// Refusal must precede durable intake, provider markers and dispatch.
describe('ADR-007 unmodelled production worker boundaries', () => {
  const original = process.env.NODE_ENV;
  beforeEach(() => {
    process.env.NODE_ENV = 'production';
  });
  afterAll(() => {
    process.env.NODE_ENV = original;
  });
  const refusal = {
    response: expect.objectContaining({
      code: 'RELEASE_AUTHORITY_UNAVAILABLE',
    }),
  };
  it('queue worker refuses before tenant admission or failure bookkeeping', async () => {
    const drain = Object.create(JobDrainService.prototype) as JobDrainService;
    await expect(
      Reflect.get(drain, 'runJob').call(drain, { id: 'job-1' }),
    ).rejects.toMatchObject(refusal);
  });
  it('external child effect refuses before provider admission or dispatch marker', async () => {
    const prisma = Object.create(PrismaService.prototype) as PrismaService;
    const dispatch = jest.fn(async () => undefined);
    await expect(
      dispatchExternalDeliveryOnce(
        prisma,
        {
          id: 'job-1',
          queue: 'email',
          payload: {},
          lease_token: 'lease-1',
        },
        dispatch,
        jest.fn(),
      ),
    ).rejects.toMatchObject(refusal);
    expect(dispatch).not.toHaveBeenCalled();
  });
});
