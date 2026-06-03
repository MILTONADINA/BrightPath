import { describe, it, expect } from 'vitest';
import {
  messageSchema,
  bulkMessageSchema,
  smsContentSchema,
  whatsappContentSchema,
} from '@/lib/validations/messaging';

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000';

describe('messageSchema', () => {
  const validMessage = {
    recipients: [VALID_UUID],
    subject: 'Important Notice',
    message: 'Please attend the meeting tomorrow morning.',
    channel: 'email' as const,
  };

  it('accepts a valid message', () => {
    expect(() => messageSchema.parse(validMessage)).not.toThrow();
  });

  it('defaults priority to "normal"', () => {
    const result = messageSchema.parse(validMessage);
    expect(result.priority).toBe('normal');
  });

  it('rejects empty recipients array', () => {
    expect(() => messageSchema.parse({ ...validMessage, recipients: [] })).toThrow();
  });

  it('rejects more than 500 recipients', () => {
    const tooMany = Array(501).fill(VALID_UUID);
    expect(() => messageSchema.parse({ ...validMessage, recipients: tooMany })).toThrow();
  });

  it('rejects invalid recipient UUID', () => {
    expect(() =>
      messageSchema.parse({ ...validMessage, recipients: ['not-a-uuid'] })
    ).toThrow();
  });

  it('rejects subject shorter than 3 characters', () => {
    expect(() => messageSchema.parse({ ...validMessage, subject: 'Hi' })).toThrow();
  });

  it('rejects subject over 200 characters', () => {
    expect(() =>
      messageSchema.parse({ ...validMessage, subject: 'A'.repeat(201) })
    ).toThrow();
  });

  it('rejects subject with special characters', () => {
    expect(() =>
      messageSchema.parse({ ...validMessage, subject: 'Hello <script>' })
    ).toThrow();
  });

  it('rejects message shorter than 10 characters', () => {
    expect(() => messageSchema.parse({ ...validMessage, message: 'Too short' })).toThrow();
  });

  it('rejects message over 5000 characters', () => {
    expect(() =>
      messageSchema.parse({ ...validMessage, message: 'A'.repeat(5001) })
    ).toThrow();
  });

  it('accepts all valid channels', () => {
    const channels = ['email', 'sms', 'whatsapp', 'in_app'] as const;
    channels.forEach((channel) => {
      expect(() => messageSchema.parse({ ...validMessage, channel })).not.toThrow();
    });
  });

  it('accepts all valid priorities', () => {
    const priorities = ['low', 'normal', 'high', 'urgent'] as const;
    priorities.forEach((priority) => {
      expect(() => messageSchema.parse({ ...validMessage, priority })).not.toThrow();
    });
  });

  it('accepts scheduled_at as a future date', () => {
    const future = new Date(Date.now() + 3600000);
    expect(() =>
      messageSchema.parse({ ...validMessage, scheduled_at: future })
    ).not.toThrow();
  });

  it('rejects scheduled_at in the past', () => {
    const past = new Date(Date.now() - 3600000);
    expect(() =>
      messageSchema.parse({ ...validMessage, scheduled_at: past })
    ).toThrow();
  });
});

describe('bulkMessageSchema', () => {
  const validBulk = {
    recipients: [VALID_UUID],
    subject: 'School Wide Announcement',
    message: 'This message is for all students and parents.',
    channel: 'email' as const,
    recipient_type: 'all_students' as const,
  };

  it('accepts a valid bulk message', () => {
    expect(() => bulkMessageSchema.parse(validBulk)).not.toThrow();
  });

  it('accepts all valid recipient types', () => {
    const types = ['all_students', 'all_parents', 'all_staff', 'class', 'department', 'role'] as const;
    types.forEach((recipient_type) => {
      expect(() =>
        bulkMessageSchema.parse({ ...validBulk, recipient_type })
      ).not.toThrow();
    });
  });

  it('rejects invalid recipient_type', () => {
    expect(() =>
      bulkMessageSchema.parse({ ...validBulk, recipient_type: 'everyone' })
    ).toThrow();
  });

  it('accepts optional recipient_filters', () => {
    expect(() =>
      bulkMessageSchema.parse({
        ...validBulk,
        recipient_filters: { class_id: VALID_UUID },
      })
    ).not.toThrow();
  });
});

describe('smsContentSchema', () => {
  const validSMS = {
    message: 'Your child is absent today.',
    phone: '+254712345678',
  };

  it('accepts a valid SMS', () => {
    expect(() => smsContentSchema.parse(validSMS)).not.toThrow();
  });

  it('rejects message over 160 characters', () => {
    expect(() =>
      smsContentSchema.parse({ ...validSMS, message: 'A'.repeat(161) })
    ).toThrow();
  });

  it('rejects message shorter than 10 characters', () => {
    expect(() => smsContentSchema.parse({ ...validSMS, message: 'Short' })).toThrow();
  });

  it('rejects invalid phone format', () => {
    expect(() => smsContentSchema.parse({ ...validSMS, phone: 'abc' })).toThrow();
  });

  it('accepts international phone format', () => {
    expect(() =>
      smsContentSchema.parse({ ...validSMS, phone: '+256701234567' })
    ).not.toThrow();
  });
});

describe('whatsappContentSchema', () => {
  const validWA = {
    message: 'Hello, this is a WhatsApp message for parents.',
    phone: '+254712345678',
  };

  it('accepts a valid WhatsApp message', () => {
    expect(() => whatsappContentSchema.parse(validWA)).not.toThrow();
  });

  it('accepts message up to 4096 characters', () => {
    expect(() =>
      whatsappContentSchema.parse({ ...validWA, message: 'A'.repeat(4096) })
    ).not.toThrow();
  });

  it('rejects message over 4096 characters', () => {
    expect(() =>
      whatsappContentSchema.parse({ ...validWA, message: 'A'.repeat(4097) })
    ).toThrow();
  });

  it('accepts optional media_url', () => {
    expect(() =>
      whatsappContentSchema.parse({ ...validWA, media_url: 'https://example.com/image.jpg' })
    ).not.toThrow();
  });

  it('accepts empty string for media_url', () => {
    expect(() =>
      whatsappContentSchema.parse({ ...validWA, media_url: '' })
    ).not.toThrow();
  });

  it('rejects invalid media_url', () => {
    expect(() =>
      whatsappContentSchema.parse({ ...validWA, media_url: 'not-a-url' })
    ).toThrow();
  });
});
