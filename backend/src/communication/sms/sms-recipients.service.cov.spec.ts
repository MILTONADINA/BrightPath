import { SmsRecipientsService } from './sms-recipients.service';
import * as helper from './sms-recipient-materialization.helper';

jest.mock('./sms-recipient-materialization.helper');

describe('SmsRecipientsService', () => {
  const prisma = {} as never;
  const service = new SmsRecipientsService(prisma);
  beforeEach(() => {
    jest.clearAllMocks();
    (helper.loadAllParentPhones as jest.Mock).mockResolvedValue([
      { phone: 'a' },
    ]);
    (helper.loadScopedGuardianPhones as jest.Mock).mockResolvedValue([
      { phone: 'b' },
    ]);
  });

  it('all-parent lookup defaults to routine intent and is tenant scoped', async () => {
    await expect(service.getAllParentPhones('t1')).resolves.toEqual([
      { phone: 'a' },
    ]);
    expect(helper.loadAllParentPhones).toHaveBeenCalledWith(
      prisma,
      't1',
      'routine',
    );
  });

  it('class lookup filters to enrolled students of that class in the tenant', async () => {
    await service.getClassParentPhones('t1', 'c1', 'emergency' as never);
    const [, tenant, where, intent] = (
      helper.loadScopedGuardianPhones as jest.Mock
    ).mock.calls[0];
    expect(tenant).toBe('t1');
    expect(where).toMatchObject({
      tenant_id: 't1',
      class_section_id: 'c1',
      deleted_at: null,
    });
    expect(where.status.in.length).toBeGreaterThan(0);
    expect(intent).toBe('emergency');
  });

  it('grade-level lookup filters by grade level and tenant', async () => {
    await expect(
      service.getGradeLevelParentPhones('t1', 'g1'),
    ).resolves.toEqual([{ phone: 'b' }]);
    const [, , where, intent] = (helper.loadScopedGuardianPhones as jest.Mock)
      .mock.calls[0];
    expect(where).toMatchObject({
      tenant_id: 't1',
      grade_level_id: 'g1',
      deleted_at: null,
    });
    expect(intent).toBe('routine');
  });
});
