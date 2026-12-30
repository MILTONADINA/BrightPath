import { AdmissionsEvidenceItemController } from './admissions-evidence-item.controller';

const req = { user: { tenant_id: 't1', sub: 'a1' } } as never;

describe('AdmissionsEvidenceItemController', () => {
  const items = {
    reserve: jest.fn(),
    confirmReceipt: jest.fn(),
    verify: jest.fn(),
  };
  const c = new AdmissionsEvidenceItemController(items as never);
  beforeEach(() => jest.resetAllMocks());

  it('reserves an upload for an open request', async () => {
    items.reserve.mockResolvedValue('reservation');
    const dto = {} as never;
    await expect(c.reserve(req, 'app-1', 'req-1', dto)).resolves.toBe(
      'reservation',
    );
    expect(items.reserve).toHaveBeenCalledWith(
      't1',
      'app-1',
      'req-1',
      dto,
      'a1',
    );
  });

  it('confirms receipt for one item', async () => {
    items.confirmReceipt.mockResolvedValue('received');
    const dto = {} as never;
    await expect(c.confirmReceipt(req, 'app-1', 'item-1', dto)).resolves.toBe(
      'received',
    );
    expect(items.confirmReceipt).toHaveBeenCalledWith(
      't1',
      'app-1',
      'item-1',
      dto,
      'a1',
    );
  });

  it('verifies one item', async () => {
    items.verify.mockResolvedValue('verified');
    const dto = {} as never;
    await expect(c.verify(req, 'app-1', 'item-1', dto)).resolves.toBe(
      'verified',
    );
    expect(items.verify).toHaveBeenCalledWith(
      't1',
      'app-1',
      'item-1',
      dto,
      'a1',
    );
  });
});
