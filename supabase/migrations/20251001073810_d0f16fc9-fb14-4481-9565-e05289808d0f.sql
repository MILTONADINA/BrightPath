-- Insert notification templates for new features

-- Principal Transfer Templates
INSERT INTO notification_templates (tenant_id, name, channel, subject, body, variables) 
SELECT 
  t.id,
  'principal_transfer_approved',
  'email',
  'You are now Principal of {{school_name}}',
  'Dear {{recipient_name}},

You have been appointed as the new Principal of {{school_name}}. 

Your account is now active with full principal privileges. Please log in to access your dashboard and review the school operations.

If you did not expect this appointment, please contact our support team immediately.

Best regards,
SchoolHub Team',
  '{"recipient_name": "string", "school_name": "string"}'::jsonb
FROM tenants t
ON CONFLICT DO NOTHING;

INSERT INTO notification_templates (tenant_id, name, channel, subject, body, variables)
SELECT 
  t.id,
  'principal_transfer_demoted',
  'email',
  'Principal Role Transfer Notification',
  'Dear {{recipient_name}},

This is to inform you that the Principal role for {{school_name}} has been transferred to {{new_principal_email}}.

Your account has been updated to Admin role. You will continue to have access to most administrative functions.

If you have any questions, please contact our support team.

Best regards,
SchoolHub Team',
  '{"recipient_name": "string", "school_name": "string", "new_principal_email": "string"}'::jsonb
FROM tenants t
ON CONFLICT DO NOTHING;

-- Grade Release Templates
INSERT INTO notification_templates (tenant_id, name, channel, subject, body, variables)
SELECT 
  t.id,
  'grades_released',
  'sms',
  NULL,
  'Dear Parent, grades for {{assessment_name}} have been released for {{student_name}}. Log in to view the results. - {{school_name}}',
  '{"student_name": "string", "assessment_name": "string", "school_name": "string"}'::jsonb
FROM tenants t
ON CONFLICT DO NOTHING;

INSERT INTO notification_templates (tenant_id, name, channel, subject, body, variables)
SELECT 
  t.id,
  'grades_released_email',
  'email',
  'Grades Released: {{assessment_name}}',
  'Dear Parent/Guardian,

We are pleased to inform you that grades for {{assessment_name}} have been released for your child, {{student_name}}.

Please log in to your parent portal to view the detailed results.

Assessment Details:
- Name: {{assessment_name}}
- Date: {{assessment_date}}
- Total Marks: {{total_marks}}

Best regards,
{{school_name}}',
  '{"student_name": "string", "assessment_name": "string", "assessment_date": "string", "total_marks": "string", "school_name": "string"}'::jsonb
FROM tenants t
ON CONFLICT DO NOTHING;

-- Invoice Overdue Templates
INSERT INTO notification_templates (tenant_id, name, channel, subject, body, variables)
SELECT 
  t.id,
  'invoice_overdue_reminder',
  'email',
  'Payment Reminder - Invoice {{invoice_number}}',
  'Dear Parent/Guardian,

This is a reminder that Invoice #{{invoice_number}} for {{student_name}} is overdue by {{days_overdue}} days.

Outstanding Balance: {{balance}}
Due Date: {{due_date}}

Please settle this invoice at your earliest convenience to avoid any interruption to your child''s education.

You can make payment via M-Pesa or at the school office.

Best regards,
{{school_name}}',
  '{"student_name": "string", "invoice_number": "string", "days_overdue": "string", "balance": "string", "due_date": "string", "school_name": "string"}'::jsonb
FROM tenants t
ON CONFLICT DO NOTHING;

-- Assessment Rejection Template
INSERT INTO notification_templates (tenant_id, name, channel, subject, body, variables)
SELECT 
  t.id,
  'assessment_rejected',
  'email',
  'Assessment Returned for Revision - {{assessment_name}}',
  'Dear {{teacher_name}},

The assessment "{{assessment_name}}" has been returned for revision.

Reason: {{rejection_reason}}

Please review the feedback and resubmit when ready.

Best regards,
{{school_name}} Administration',
  '{"teacher_name": "string", "assessment_name": "string", "rejection_reason": "string", "school_name": "string"}'::jsonb
FROM tenants t
ON CONFLICT DO NOTHING;

COMMENT ON TABLE notification_templates IS 'Templates for automated notifications across all channels';