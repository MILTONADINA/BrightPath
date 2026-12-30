jest.mock('./ict-devices-custody.helper', () => ({
  correctCustodyAtomically: jest.fn(),
  registerDeviceAtomically: jest.fn(),
  replayCustodyIntent: jest.fn(),
  replayRegisterIntent: jest.fn(),
}));
jest.mock('./ict-devices-scope.helper', () => ({
  assertCustodianInLeaf: jest.fn(),
  deviceScopeWhere: jest.fn(),
  requireWritableLeaf: jest.fn(async () => 'leaf1'),
  resolveIctLeaves: jest.fn(),
}));
jest.mock('./ict-devices-projection.helper', () => ({
  ...jest.requireActual('./ict-devices-projection.helper'),
  ictSemanticDigest: jest.fn(() => 'digest'),
}));

import { ErrorCode } from '../../common/errors/error-codes';
import {
  correctCustodyAtomically,
  registerDeviceAtomically,
  replayCustodyIntent,
  replayRegisterIntent,
} from './ict-devices-custody.helper';
import { deviceScopeWhere, resolveIctLeaves } from './ict-devices-scope.helper';
import { IctDevicesService } from './ict-devices.service';

const actor = { tenantId: 't1', actorId: 'u1' } as never;
const prisma = {
  ict_devices: {
    findFirst: jest.fn(async () => ({
      id: 'd1',
      organization_id: 'leaf1',
      version: 2,
    })),
  },
};
const svc = new IctDevicesService(
  prisma as never,
  { logAwait: jest.fn() } as never,
  {} as never,
);

const registerDto = {
  intent_id: 'i1',
  organization_id: 'leaf1',
  asset_tag: 'A1',
  type: 'laptop',
  status: 'active',
} as never;
const correctDto = {
  intent_id: 'i2',
  expected_version: 2,
  to_custodian_id: 'c1',
  reason: 'swap',
} as never;

beforeEach(() => {
  jest.clearAllMocks();
  (resolveIctLeaves as jest.Mock).mockResolvedValue(['leaf1']);
  (deviceScopeWhere as jest.Mock).mockReturnValue({ scoped: true });
  (replayRegisterIntent as jest.Mock).mockResolvedValue(null);
  (replayCustodyIntent as jest.Mock).mockResolvedValue(null);
  (registerDeviceAtomically as jest.Mock).mockResolvedValue(null);
  (correctCustodyAtomically as jest.Mock).mockResolvedValue(null);
});

describe('IctDevicesService lost-race outcomes', () => {
  it('register answers the concurrent twin outcome scoped to tenant and leaf', async () => {
    const twin = { id: 'dev-twin' };
    (replayRegisterIntent as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(twin);
    await expect(svc.registerDevice(actor, registerDto)).resolves.toBe(twin);
    expect(replayRegisterIntent).toHaveBeenLastCalledWith(
      prisma,
      't1',
      'leaf1',
      'i1',
      'digest',
    );
  });

  it('register refuses when the intent belongs to another leaf request', async () => {
    await expect(svc.registerDevice(actor, registerDto)).rejects.toMatchObject({
      code: ErrorCode.ICT_INTENT_CONFLICT,
    });
  });

  it('custody correction answers the concurrent twin outcome', async () => {
    const twin = { id: 'ev-twin' };
    (replayCustodyIntent as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(twin);
    await expect(svc.correctCustody(actor, 'd1', correctDto)).resolves.toBe(
      twin,
    );
    expect(deviceScopeWhere).toHaveBeenCalledWith('t1', ['leaf1'], 'd1');
    expect(prisma.ict_devices.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { scoped: true } }),
    );
  });

  it('custody correction refuses a reused intent when no twin committed', async () => {
    await expect(
      svc.correctCustody(actor, 'd1', correctDto),
    ).rejects.toMatchObject({ code: ErrorCode.ICT_INTENT_CONFLICT });
  });
});
