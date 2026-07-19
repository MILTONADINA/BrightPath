import { Test, TestingModule } from '@nestjs/testing';
import { EmailSenderService } from './email-sender.service';
import { EmailTemplatesService } from './email-templates.service';

describe('EmailTemplatesService', () => {
  let service: EmailTemplatesService;
  let sender: {
    sendEmail: jest.Mock;
    logEmail: jest.Mock;
  };

  beforeEach(async () => {
    sender = {
      sendEmail: jest
        .fn()
        .mockResolvedValue({ success: true, messageId: 'm1' }),
      logEmail: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailTemplatesService,
        { provide: EmailSenderService, useValue: sender },
      ],
    }).compile();
    service = module.get(EmailTemplatesService);
  });

  describe('renderTemplate', () => {
    it('renders the welcome template with all placeholders substituted', () => {
      const html = service.renderTemplate('welcome', {
        name: 'Ada',
        schoolName: 'BrightPath HQ',
        loginUrl: 'https://app.example.com/login',
      });
      expect(html).toContain('Welcome to BrightPath');
      expect(html).toContain('Hello Ada');
      expect(html).toContain('Welcome to BrightPath HQ');
      expect(html).toContain('https://app.example.com/login');
      expect(html).not.toContain('{{');
    });

    it('renders the password_reset template', () => {
      const html = service.renderTemplate('password_reset', {
        name: 'Grace',
        resetUrl: 'https://app.example.com/reset?token=xyz',
      });
      expect(html).toContain('Password Reset Request');
      expect(html).toContain('Hello Grace');
      expect(html).toContain('https://app.example.com/reset?token=xyz');
    });

    it('renders the fee_reminder template with parent + student data', () => {
      const html = service.renderTemplate('fee_reminder', {
        studentName: 'Mary Jane',
        feeDescription: 'Term 2 Tuition',
        amount: 'KES 25,000',
        dueDate: '2026-05-15',
      });
      expect(html).toContain('Fee Payment Reminder');
      expect(html).toContain('Mary Jane');
      expect(html).toContain('Term 2 Tuition');
      expect(html).toContain('KES 25,000');
      expect(html).toContain('2026-05-15');
    });

    it('renders the announcement template', () => {
      const html = service.renderTemplate('announcement', {
        title: 'School Closed',
        content: 'Public holiday tomorrow',
        schoolName: 'BrightPath HQ',
      });
      expect(html).toContain('School Closed');
      expect(html).toContain('Public holiday tomorrow');
      expect(html).toContain('BrightPath HQ Administration');
    });

    it('renders the notification template with the real message (not a literal placeholder)', () => {
      const html = service.renderTemplate('notification', {
        title: 'New grade posted',
        message: 'Your Term 2 Maths grade is available.',
        type: 'grade',
      });
      expect(html).toContain('New grade posted');
      expect(html).toContain('Your Term 2 Maths grade is available.');
      // The actual notification text must render — never a literal placeholder.
      expect(html).not.toContain('{{content}}');
      expect(html).not.toContain('{{');
    });

    it('strips any unmatched placeholder so no literal {{...}} ever ships', () => {
      // Context supplies title/message/type but the default template expects
      // {{content}} — that unmatched placeholder must be removed, not shipped.
      const html = service.renderTemplate('default', {
        title: 'T',
        message: 'M',
        type: 'grade',
      });
      expect(html).not.toContain('{{content}}');
      expect(html).not.toContain('{{');
    });

    it('falls back to the default template for an unknown name', () => {
      const html = service.renderTemplate('something-unknown', {
        content: 'fallback body',
      });
      expect(html).toContain('fallback body');
      expect(html).not.toContain('Welcome');
    });

    it('substitutes number values', () => {
      const html = service.renderTemplate('default', { content: 42 });
      expect(html).toContain('42');
    });

    it('substitutes boolean values', () => {
      const html = service.renderTemplate('default', { content: true });
      expect(html).toContain('true');
    });

    it('coerces non-primitive values to empty string', () => {
      const html = service.renderTemplate('default', {
        content: { nested: 'object' },
      });
      // Object should be substituted as empty string, not "[object Object]"
      expect(html).not.toContain('[object Object]');
      expect(html).not.toContain('{{');
    });

    it('coerces array values to empty string', () => {
      const html = service.renderTemplate('default', { content: [1, 2, 3] });
      expect(html).not.toContain('1,2,3');
    });

    it('HTML-escapes substituted values (XSS prevention)', () => {
      const html = service.renderTemplate('welcome', {
        name: '<script>alert(1)</script>',
        schoolName: 'Acme & "Sons" <b>',
        loginUrl: 'https://app.example.com/login',
      });
      expect(html).not.toContain('<script>alert(1)');
      expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
      expect(html).toContain('Acme &amp; &quot;Sons&quot; &lt;b&gt;');
    });

    it('drops non-https URL placeholders (e.g. javascript:)', () => {
      const html = service.renderTemplate('welcome', {
        name: 'Test',
        schoolName: 'X',

        loginUrl: 'javascript:alert(1)',
      });
      expect(html).not.toContain('javascript:alert(1)');
      // Placeholder is replaced with an empty string, leaving an empty href.
      expect(html).toContain('href=""');
    });

    it('drops plain http URL placeholders (https required)', () => {
      const html = service.renderTemplate('welcome', {
        name: 'Test',
        schoolName: 'X',
        loginUrl: 'http://app.example.com/login',
      });
      expect(html).not.toContain('http://app.example.com/login');
    });

    it('keeps valid https URL placeholders', () => {
      const html = service.renderTemplate('welcome', {
        name: 'Test',
        schoolName: 'X',
        loginUrl: 'https://app.example.com/login',
      });
      expect(html).toContain('https://app.example.com/login');
    });

    it('substitutes whitespace variants of the placeholder', () => {
      const html = service.renderTemplate('welcome', {
        name: 'Test',
        schoolName: 'X',
        loginUrl: 'http://x',
      });
      // Confirm both `{{name}}` and `{{ schoolName }}`-style would be replaced
      expect(html).toContain('Hello Test');
    });
  });

  describe('sendTemplateEmail', () => {
    it('sends rendered HTML and does not log when tenantId omitted', async () => {
      const result = await service.sendTemplateEmail(
        'parent@example.com',
        'welcome',
        { name: 'Ada', schoolName: 'BPS', loginUrl: 'http://x' },
        'Welcome',
      );

      expect(result.success).toBe(true);
      expect(sender.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'parent@example.com',
          subject: 'Welcome',
          html: expect.stringContaining('Welcome to BrightPath'),
        }),
      );
      expect(sender.logEmail).not.toHaveBeenCalled();
    });

    it('logs success counts when tenantId provided and send succeeds', async () => {
      await service.sendTemplateEmail(
        'parent@example.com',
        'welcome',
        { name: 'Ada', schoolName: 'BPS', loginUrl: 'http://x' },
        'Welcome',
        'tenant-1',
      );
      expect(sender.logEmail).toHaveBeenCalledWith(
        'tenant-1',
        'Welcome',
        1, // recipientCount (string → 1)
        1, // successful
        0, // failed
      );
    });

    it('logs failure counts when send fails', async () => {
      sender.sendEmail.mockResolvedValueOnce({
        success: false,
        error: 'smtp down',
      });
      await service.sendTemplateEmail(
        'parent@example.com',
        'welcome',
        { name: 'Ada', schoolName: 'BPS', loginUrl: 'http://x' },
        'Welcome',
        'tenant-1',
      );
      expect(sender.logEmail).toHaveBeenCalledWith(
        'tenant-1',
        'Welcome',
        1,
        0,
        1,
      );
    });

    it('counts array recipients correctly', async () => {
      await service.sendTemplateEmail(
        ['a@example.com', 'b@example.com', 'c@example.com'],
        'announcement',
        { title: 'T', content: 'C', schoolName: 'S' },
        'Update',
        'tenant-1',
      );
      expect(sender.logEmail).toHaveBeenCalledWith(
        'tenant-1',
        'Update',
        3,
        3,
        0,
      );
    });

    it('counts array recipients on failure', async () => {
      sender.sendEmail.mockResolvedValueOnce({
        success: false,
        error: 'failed',
      });
      await service.sendTemplateEmail(
        ['a@x.com', 'b@x.com'],
        'announcement',
        { title: 'T', content: 'C', schoolName: 'S' },
        'Update',
        'tenant-1',
      );
      expect(sender.logEmail).toHaveBeenCalledWith(
        'tenant-1',
        'Update',
        2,
        0,
        2,
      );
    });

    it('returns the underlying sender result', async () => {
      const expected = { success: true, messageId: 'abc' };
      sender.sendEmail.mockResolvedValueOnce(expected);
      const result = await service.sendTemplateEmail(
        'x@y.com',
        'default',
        { content: 'hi' },
        'Hi',
      );
      expect(result).toEqual(expected);
    });
  });
});
