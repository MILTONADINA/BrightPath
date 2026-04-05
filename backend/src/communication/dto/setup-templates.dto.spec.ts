import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { SetupTemplatesDto } from './setup-templates.dto';

describe('SetupTemplatesDto', () => {
  const validTemplate = {
    name: 'Welcome Email',
    category: 'onboarding',
    subject: 'Welcome to BrightPath',
    body: 'Hello {{name}}, welcome!',
    channel: ['email'],
    variables: ['name'],
  };

  it('should pass validation with valid templates array', async () => {
    const dto = plainToInstance(SetupTemplatesDto, {
      templates: [validTemplate],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should pass with multiple templates', async () => {
    const dto = plainToInstance(SetupTemplatesDto, {
      templates: [
        validTemplate,
        {
          name: 'Fee Reminder',
          category: 'finance',
          body: 'Dear {{parent}}, fees are due.',
          channel: ['sms', 'email'],
          variables: ['parent'],
          is_default: true,
          is_active: true,
          language: 'en',
        },
      ],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail when templates is not an array', async () => {
    const dto = plainToInstance(SetupTemplatesDto, {
      templates: 'not-an-array',
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail when templates is missing', async () => {
    const dto = plainToInstance(SetupTemplatesDto, {});
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail when a template is missing required name', async () => {
    const dto = plainToInstance(SetupTemplatesDto, {
      templates: [
        {
          category: 'onboarding',
          body: 'Hello',
          channel: ['email'],
          variables: [],
        },
      ],
    });
    const errors = await validate(dto);
    // Nested validation errors appear on the templates property
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail when a template is missing required body', async () => {
    const dto = plainToInstance(SetupTemplatesDto, {
      templates: [
        {
          name: 'Test',
          category: 'onboarding',
          channel: ['email'],
          variables: [],
        },
      ],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail when a template is missing required category', async () => {
    const dto = plainToInstance(SetupTemplatesDto, {
      templates: [
        {
          name: 'Test',
          body: 'Hello',
          channel: ['email'],
          variables: [],
        },
      ],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail when channel contains non-string values', async () => {
    const dto = plainToInstance(SetupTemplatesDto, {
      templates: [
        {
          ...validTemplate,
          channel: [123],
        },
      ],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should accept optional boolean fields', async () => {
    const dto = plainToInstance(SetupTemplatesDto, {
      templates: [
        {
          ...validTemplate,
          is_default: false,
          is_active: true,
          language: 'sw',
        },
      ],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
