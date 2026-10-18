import { GuardianImportController } from './guardian-import.controller';
import { GuardianImportService } from './guardian-import.service';

describe('GuardianImportController', () => {
  const importLink = jest.fn();
  const controller = new GuardianImportController({
    importLink,
  } as unknown as GuardianImportService);
  const dto = {
    email: 'guardian@example.test',
    first_name: 'Amina',
    last_name: 'Diallo',
    phone: '+254700000001',
    admission_number: 'ADM-1',
    relationship: 'mother',
  };

  beforeEach(() => jest.clearAllMocks());

  it('forwards authenticated scope and the primary operation identity', async () => {
    importLink.mockResolvedValue({ link_id: 'link-1' });
    const req = {
      user: { sub: 'admin-1', tenant_id: 'tenant-1' },
      headers: {
        'idempotency-key': 'operation-primary',
        'x-idempotency-key': 'operation-fallback',
      },
    };

    await expect(controller.importLink(dto, req as never)).resolves.toEqual({
      link_id: 'link-1',
    });
    expect(importLink).toHaveBeenCalledWith(
      dto,
      'admin-1',
      'tenant-1',
      'operation-primary',
    );
  });

  it('fails closed through empty auth context and accepts the fallback header', () => {
    controller.importLink(dto, {
      headers: { 'x-idempotency-key': 'operation-fallback' },
    } as never);
    expect(importLink).toHaveBeenCalledWith(dto, '', '', 'operation-fallback');
  });
});
