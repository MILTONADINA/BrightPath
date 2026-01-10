export type MessageChannel = "email" | "sms" | "whatsapp";
export type RecipientType = "all_parents" | "class" | "individual";

export interface MessageTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  channel: MessageChannel;
}

export const MESSAGE_TEMPLATES: MessageTemplate[] = [
  {
    id: "attendance_reminder",
    name: "Attendance Reminder",
    subject: "Attendance Notice",
    body: "Dear Parent/Guardian,\n\nThis is to inform you that your child was absent today. Please contact the school if you have any concerns.\n\nThank you.",
    channel: "sms",
  },
  {
    id: "grade_release",
    name: "Grade Release Notification",
    subject: "New Grades Available",
    body: "Dear Parent/Guardian,\n\nNew grades for your child are now available. Please log in to view the report card.\n\nThank you.",
    channel: "email",
  },
  {
    id: "fee_reminder",
    name: "Fee Reminder",
    subject: "Fee Payment Reminder",
    body: "Dear Parent/Guardian,\n\nThis is a reminder that fee payment is due. Please make payment at your earliest convenience.\n\nThank you.",
    channel: "sms",
  },
  {
    id: "general_announcement",
    name: "General Announcement",
    subject: "School Announcement",
    body: "Dear Parent/Guardian,\n\nThis is a general announcement from the school. Please check your portal for details.\n\nThank you.",
    channel: "whatsapp",
  },
];
