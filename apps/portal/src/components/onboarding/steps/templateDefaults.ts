export const DEFAULT_TEMPLATES = {
  feeReminder: {
    sms: "Dear {{guardian_name}}, this is a reminder that {{student_name}}'s fee of {{amount}} is due on {{due_date}}. Please pay via M-Pesa to {{school_paybill}}. - {{school_name}}",
    email: {
      subject: "Fee Payment Reminder - {{student_name}}",
      body: `Dear {{guardian_name}},

This is a friendly reminder that the fee payment for {{student_name}} (Admission No: {{admission_number}}) is due on {{due_date}}.

Amount Due: {{amount}}
Payment Method: M-Pesa Paybill {{school_paybill}}

If you have already made this payment, please disregard this message.

Best regards,
{{school_name}}`,
    },
  },
  gradePublished: {
    sms: "Hello {{guardian_name}}, {{student_name}}'s {{assessment_name}} results are now available. Please log in to view. - {{school_name}}",
    email: {
      subject: "{{assessment_name}} Results Available - {{student_name}}",
      body: `Dear {{guardian_name}},

The results for {{assessment_name}} are now available for {{student_name}}.

Please log in to the parent portal to view the detailed report card.

Best regards,
{{school_name}}`,
    },
  },
  absenceAlert: {
    sms: "Alert: {{student_name}} was absent from school on {{date}}. If this is an error, please contact us. - {{school_name}}",
    email: {
      subject: "Attendance Alert - {{student_name}}",
      body: `Dear {{guardian_name}},

This is to inform you that {{student_name}} was marked absent from school on {{date}}.

If your child was present or if there's a valid reason for the absence, please contact the school office.

Best regards,
{{school_name}}`,
    },
  },
};

export type TemplatesState = typeof DEFAULT_TEMPLATES;
