import 'reflect-metadata';
import { type Type } from '@nestjs/common';
import {
  PARAMTYPES_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { ExportController } from './export.controller';
import { ExportStudentsController } from './export-students.controller';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { LegacyExportQueryDto } from './dto/legacy-export-query.dto';
import { ExportGradesController } from './export-grades.controller';
import { LegacyGradesExportQueryDto } from './dto/legacy-grades-export-query.dto';

const routes = [
  [ExportController, 'getStudentsJson'],
  [ExportController, 'getStaffJson'],
  [ExportStudentsController, 'exportStudents'],
  [ExportGradesController, 'exportGrades'],
] as const;
const valid = {
  purpose: 'statutory_return',
  recipient_id: '11111111-1111-4111-8111-111111111111',
};

// Feature 53 FR-001..FR-004 (BP-BLUEPRINT-0387-001); feature 52 FR-004
// (BP-EXPORT-001). Syntax validation never replaces lifecycle authorization.
describe('INV-CONTRACT-009 legacy export query bindings', () => {
  it.each(routes)(
    '%s.%s binds a strict whole-query DTO accepting only well-formed purpose and recipient_id',
    async (controller, method) => {
      const args = Reflect.getMetadata(
        ROUTE_ARGS_METADATA,
        controller,
        method,
      ) as Record<string, { index: number; data?: string }>;
      const query = Object.entries(args).find(([key]) =>
        key.startsWith(`${RouteParamtypes.QUERY}:`),
      );
      expect(query).toBeDefined();
      if (!query)
        throw new Error('documented export query has no @Query binding');
      expect(query[1].data).toBeUndefined();
      const types = Reflect.getMetadata(
        PARAMTYPES_METADATA,
        controller.prototype,
        method,
      ) as Type<object>[];
      const metatype = types[query[1].index];
      if (controller === ExportGradesController) {
        expect(metatype).toBe(LegacyGradesExportQueryDto);
        expect(new metatype()).toBeInstanceOf(LegacyExportQueryDto);
      } else {
        expect(metatype).toBe(LegacyExportQueryDto);
      }
      const pipe = new BrightPathValidationPipe();
      await expect(
        pipe.transform(valid, { type: 'query', metatype }),
      ).resolves.toMatchObject(valid);
      for (const purpose of ['ab', 'a'.repeat(64), 'a0_.-']) {
        await expect(
          pipe.transform({ ...valid, purpose }, { type: 'query', metatype }),
        ).resolves.toMatchObject({ ...valid, purpose });
      }
      for (const input of [
        { ...valid, unknown: 'not allowed' },
        { ...valid, tenant_id: valid.recipient_id },
        { ...valid, organization_id: valid.recipient_id },
        { ...valid, purpose: '../invalid' },
        { ...valid, purpose: '' },
        { ...valid, purpose: 'a' },
        { ...valid, purpose: 'UPPERCASE' },
        { ...valid, purpose: '1statutory' },
        { ...valid, purpose: null },
        { ...valid, purpose: 12 },
        { ...valid, purpose: { nested: 'statutory_return' } },
        { ...valid, purpose: 'a'.repeat(65) },
        { ...valid, purpose: ['statutory_return'] },
        { ...valid, purpose: ['statutory_return', 'another_purpose'] },
        { ...valid, recipient_id: 'not-a-uuid' },
        { ...valid, recipient_id: null },
        { ...valid, recipient_id: 12 },
        { ...valid, recipient_id: { nested: valid.recipient_id } },
        { ...valid, recipient_id: [valid.recipient_id] },
        { ...valid, recipient_id: [valid.recipient_id, valid.recipient_id] },
        { purpose: valid.purpose },
        { recipient_id: valid.recipient_id },
      ]) {
        await expect(
          pipe.transform(input, { type: 'query', metatype }),
        ).rejects.toMatchObject({ status: 400 });
      }
    },
  );
});

describe('INV-CONTRACT-009 optional grades export filters', () => {
  it.each(['studentId', 'termId'])(
    'validates the whole query including optional %s without coercion',
    async (field) => {
      const pipe = new BrightPathValidationPipe();
      const metadata = {
        type: 'query' as const,
        metatype: LegacyGradesExportQueryDto,
      };
      await expect(
        pipe.transform({ ...valid, [field]: valid.recipient_id }, metadata),
      ).resolves.toMatchObject({ ...valid, [field]: valid.recipient_id });
      for (const value of [
        null,
        '',
        'not-a-uuid',
        12,
        { nested: valid.recipient_id },
        [valid.recipient_id],
        [valid.recipient_id, valid.recipient_id],
      ]) {
        await expect(
          pipe.transform({ ...valid, [field]: value }, metadata),
        ).rejects.toMatchObject({
          status: 400,
          code: 'VALIDATION.FIELD_INVALID',
        });
      }
    },
  );
});
