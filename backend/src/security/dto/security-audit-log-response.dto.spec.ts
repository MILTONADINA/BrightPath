import {
  SecurityAuditLogPageDto,
  SecurityAuditLogRowDto,
} from './security-audit-log-response.dto';

describe('FR-011 security audit log response DTO', () => {
  it('FR-011 names assertion_class, evidence_label and client_asserted on every row', () => {
    const row = new SecurityAuditLogRowDto();
    row.id = '11111111-1111-4111-8111-111111111111';
    row.assertion_class = 'CLIENT_ASSERTED';
    row.evidence_label = 'CLIENT_ASSERTED';
    row.client_asserted = true;

    const page = new SecurityAuditLogPageDto();
    page.data = [row];

    expect(page.data[0]).toEqual({
      id: row.id,
      assertion_class: 'CLIENT_ASSERTED',
      evidence_label: 'CLIENT_ASSERTED',
      client_asserted: true,
    });
  });
});
