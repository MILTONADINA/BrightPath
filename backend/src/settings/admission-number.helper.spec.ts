import { SettingsAiService } from './settings-ai.service';

const T = 'tenant-1';

describe('getNextAdmissionNumber — missing settings row', () => {
  let prisma: any;
  let service: SettingsAiService;

  beforeEach(() => {
    let claimed = 0;
    prisma = {
      admission_number_settings: {
        // Tenant has NO settings row.
        findUnique: jest.fn().mockResolvedValue(null),
      },
      // The atomic INSERT ... ON CONFLICT claim advances on each call.
      $queryRaw: jest.fn().mockImplementation(() => {
        claimed += 1;
        return Promise.resolve([{ current_number: claimed }]);
      }),
    };
    service = new SettingsAiService(prisma);
  });

  it('advances (0001, 0002, …) instead of returning a constant 0001', async () => {
    const first = await service.getNextAdmissionNumber(T);
    const second = await service.getNextAdmissionNumber(T);
    const third = await service.getNextAdmissionNumber(T);

    // Old code returned '0001' on every call when the row was missing.
    expect(first).toBe('0001');
    expect(second).toBe('0002');
    expect(third).toBe('0003');
    expect(new Set([first, second, third]).size).toBe(3);
    // It went through the atomic seed/claim, not a hard-coded constant.
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(3);
  });

  it('honors existing prefix/suffix/padding when the row exists', async () => {
    prisma.admission_number_settings.findUnique.mockResolvedValue({
      prefix: 'ADM-',
      suffix: '/26',
      padding: 5,
    });
    prisma.$queryRaw.mockResolvedValueOnce([{ current_number: 42 }]);
    expect(await service.getNextAdmissionNumber(T)).toBe('ADM-00042/26');
  });
});
