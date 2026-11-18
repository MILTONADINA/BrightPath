import { feeReminderRuleListGeneration } from './fee-reminder-rule-list-generation.helper';

describe('feeReminderRuleListGeneration', () => {
  it('fingerprints every mapped rule field with deterministic ordering', async () => {
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { generation: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' },
        ]),
    };

    await expect(
      feeReminderRuleListGeneration(tx as never, 'tenant-1'),
    ).resolves.toBe('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');

    const query = tx.$queryRaw.mock.calls[0][0];
    const sql = query.strings.join('?').replace(/\s+/g, ' ');
    expect(sql).toContain(
      'r.id, r.tenant_id, r.name, CASE WHEN r.days_before_due',
    );
    expect(sql).toContain('COALESCE(r.days_before_due, r.days_after_due, 0)');
    expect(sql).toContain('r.template_id');
    expect(sql).toContain('jsonb_build_array(r.reminder_type)');
    // FR-013: a legacy NULL is_active fingerprints as disabled.
    expect(sql).toContain('COALESCE(r.is_active, FALSE)');
    expect(sql).not.toContain('COALESCE(r.is_active, TRUE)');
    expect(sql).toContain('r.created_at::text');
    expect(sql).toContain('ORDER BY r.created_at DESC, r.id DESC');
    expect(query.values).toEqual(['tenant-1']);
  });
});
