import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateReportTemplateDto,
  CreateSmsTemplateDto,
  SmsTemplatesQueryDto,
  UpdateReportTemplateDto,
  UpdateSmsTemplateDto,
} from './misc-templates.dto';

describe('CreateSmsTemplateDto', () => {
  it('passes with required fields and optional extras', async () => {
    const dto = plainToInstance(CreateSmsTemplateDto, {
      name: 'Welcome',
      category: 'onboarding',
      content: 'Hi {name}',
      variables: ['name'],
      is_active: true,
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('fails without name/content', async () => {
    const dto = plainToInstance(CreateSmsTemplateDto, {});
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'name')).toBeDefined();
    expect(errors.find((e) => e.property === 'content')).toBeDefined();
  });

  it('rejects non-string array members and non-boolean is_active', async () => {
    const dto = plainToInstance(CreateSmsTemplateDto, {
      name: 'X',
      content: 'Y',
      variables: [1, 2],
      is_active: 'yes',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'variables')).toBeDefined();
    expect(errors.find((e) => e.property === 'is_active')).toBeDefined();
  });
});

describe('UpdateSmsTemplateDto', () => {
  it('accepts an empty update', async () => {
    expect(
      await validate(plainToInstance(UpdateSmsTemplateDto, {})),
    ).toHaveLength(0);
  });

  it('rejects a too-long content', async () => {
    const dto = plainToInstance(UpdateSmsTemplateDto, {
      content: 'x'.repeat(2001),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'content')).toBeDefined();
  });
});

describe('SmsTemplatesQueryDto', () => {
  it('accepts an empty query and a string category', async () => {
    expect(
      await validate(plainToInstance(SmsTemplatesQueryDto, {})),
    ).toHaveLength(0);
    expect(
      await validate(
        plainToInstance(SmsTemplatesQueryDto, { category: 'fees' }),
      ),
    ).toHaveLength(0);
  });

  it('rejects a non-string category', async () => {
    const dto = plainToInstance(SmsTemplatesQueryDto, { category: 123 });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'category')).toBeDefined();
  });
});

describe('CreateReportTemplateDto', () => {
  it('passes with every optional field populated', async () => {
    const dto = plainToInstance(CreateReportTemplateDto, {
      name: 'Finance summary',
      description: 'monthly',
      report_type: 'finance',
      query_config: { table: 'invoices' },
      visualization_config: { type: 'bar' },
      filters: { term: 1 },
      is_public: true,
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('fails without a name', async () => {
    const dto = plainToInstance(CreateReportTemplateDto, {});
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'name')).toBeDefined();
  });

  it('rejects non-object configs and non-boolean is_public', async () => {
    const dto = plainToInstance(CreateReportTemplateDto, {
      name: 'X',
      query_config: 'no',
      visualization_config: 'no',
      filters: 'no',
      is_public: 'no',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'query_config')).toBeDefined();
    expect(
      errors.find((e) => e.property === 'visualization_config'),
    ).toBeDefined();
    expect(errors.find((e) => e.property === 'filters')).toBeDefined();
    expect(errors.find((e) => e.property === 'is_public')).toBeDefined();
  });

  it('plain instantiation does not throw', () => {
    expect(() => new CreateReportTemplateDto()).not.toThrow();
  });
});

describe('UpdateReportTemplateDto', () => {
  it('accepts an empty update', async () => {
    expect(
      await validate(plainToInstance(UpdateReportTemplateDto, {})),
    ).toHaveLength(0);
  });

  it('accepts all optional fields', async () => {
    const dto = plainToInstance(UpdateReportTemplateDto, {
      name: 'Renamed',
      description: 'desc',
      query_config: {},
      visualization_config: {},
      filters: {},
      is_public: false,
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a too-long name', async () => {
    const dto = plainToInstance(UpdateReportTemplateDto, {
      name: 'x'.repeat(201),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'name')).toBeDefined();
  });

  it('plain instantiation does not throw', () => {
    expect(() => new UpdateReportTemplateDto()).not.toThrow();
  });
});
