import { ReleaseControlService } from './release-control.service';
import * as helper from './release-control.helper';
import { validateManifest } from '../common/release-manifest-validation.helper';
import { ErrorCode } from '../common/errors/error-codes';

jest.mock('./release-control.helper', () => ({
  ...jest.requireActual('./release-control.helper'),
  buildManifestContext: jest.fn().mockResolvedValue({}),
  findReplay: jest.fn(),
  recordAdmission: jest.fn(),
  writeReceipt: jest.fn(),
  projectReceipt: jest.fn((row: { result: string }) => ({
    projected: row.result,
  })),
}));
jest.mock('../common/release-manifest-validation.helper', () => ({
  ...jest.requireActual('../common/release-manifest-validation.helper'),
  validateManifest: jest.fn(),
}));

const dto = {
  intent_id: 'i1',
  target_tenant_id: 't1',
  manifest: { manifest_id: 'm1', generation: 3 },
} as never;

function service() {
  return new ReleaseControlService({} as never, {} as never);
}

describe('ReleaseControlService admission', () => {
  beforeEach(() => jest.clearAllMocks());

  it('replays an earlier admitted intent as its projected receipt', async () => {
    (helper.findReplay as jest.Mock).mockResolvedValue({ result: 'ADMITTED' });
    await expect(service().admit(dto, 'u1')).resolves.toEqual({
      projected: 'ADMITTED',
    });
    expect(helper.recordAdmission).not.toHaveBeenCalled();
  });

  it('replays a refused intent as a refusal and a denied one as unavailable', async () => {
    (helper.findReplay as jest.Mock)
      .mockResolvedValueOnce({ result: 'REFUSED' })
      .mockResolvedValueOnce({ result: 'DENIED' });
    await expect(service().admit(dto, 'u1')).rejects.toMatchObject({
      code: ErrorCode.RELEASE_MANIFEST_REFUSED,
    });
    await expect(service().admit(dto, 'u1')).rejects.toMatchObject({
      code: ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE,
    });
  });

  it('records a refused receipt with de-duplicated reasons when validation fails', async () => {
    (helper.findReplay as jest.Mock).mockResolvedValue(null);
    (validateManifest as jest.Mock).mockReturnValue({
      ok: false,
      refusals: [{ reason: 'A' }, { reason: 'B' }, { reason: 'A' }],
    });
    (helper.writeReceipt as jest.Mock).mockResolvedValue({ result: 'REFUSED' });
    await expect(service().admit(dto, 'u1')).rejects.toMatchObject({
      code: ErrorCode.RELEASE_MANIFEST_REFUSED,
    });

    const data = (helper.writeReceipt as jest.Mock).mock.calls[0][1];
    expect(data).toMatchObject({
      intent_id: 'i1',
      action: 'ADMIT',
      result: 'REFUSED',
      reasons: ['A', 'B'],
      actor_user_id: 'u1',
    });
    expect(helper.recordAdmission).not.toHaveBeenCalled();
  });

  it('admits a valid manifest atomically with its generation', async () => {
    (helper.findReplay as jest.Mock).mockResolvedValue(null);
    (validateManifest as jest.Mock).mockReturnValue({ ok: true });
    (helper.recordAdmission as jest.Mock).mockResolvedValue({
      result: 'ADMITTED',
    });
    await expect(service().admit(dto, 'u1')).resolves.toEqual({
      projected: 'ADMITTED',
    });
    expect(
      (helper.recordAdmission as jest.Mock).mock.calls[0][3],
    ).toMatchObject({ result: 'ADMITTED', manifest_id: 'm1', generation: 3 });
  });
});
