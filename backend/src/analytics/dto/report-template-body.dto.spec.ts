import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ReportTemplateBodyDto } from './report-template-body.dto';
import { ReportTemplatesController } from '../report-templates.controller';

const errorsFor = async (body: Record<string, unknown>) =>
  validate(plainToInstance(ReportTemplateBodyDto, body));

describe('ReportTemplateBodyDto', () => {
  it('accepts a report_type of exactly 100 characters', async () => {
    expect(await errorsFor({ report_type: 'r'.repeat(100) })).toEqual([]);
  });

  it('rejects a report_type of 101 characters', async () => {
    const errors = await errorsFor({ report_type: 'r'.repeat(101) });
    expect(errors.map((e) => e.property)).toEqual(['report_type']);
    expect(errors[0].constraints).toHaveProperty('maxLength');
  });

  it('rejects a non-string report_type', async () => {
    expect(await errorsFor({ report_type: 5 })).toHaveLength(1);
  });

  it('bounds name and description', async () => {
    expect(await errorsFor({ name: 'n'.repeat(201) })).toHaveLength(1);
    expect(await errorsFor({ description: 'd'.repeat(2001) })).toHaveLength(1);
  });
});

describe('ReportTemplatesController body DTO', () => {
  const bodyParamType = (method: string) =>
    Reflect.getMetadata(
      'design:paramtypes',
      ReportTemplatesController.prototype,
      method,
    ).find((t: unknown) => t === ReportTemplateBodyDto);

  it.each(['createReportTemplate', 'updateReportTemplate'])(
    '%s validates its body with the shared ReportTemplateBodyDto',
    (method) => {
      expect(bodyParamType(method)).toBe(ReportTemplateBodyDto);
    },
  );
});
