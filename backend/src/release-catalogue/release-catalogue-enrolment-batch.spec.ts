import { Reflector } from '@nestjs/core';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { SCHOOL_CAPABILITY_KEY } from '../auth/role-grants/school-capability.guard';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { EnrolmentBatchController } from '../enrollments/enrolment-batch/enrolment-batch.controller';
import { EnrolmentBatchCreateDto } from '../enrollments/enrolment-batch/enrolment-batch.dto';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import {
  projectResponse,
  undeclaredResponseKeys,
} from '../common/validation/response-projection';
import { EnrolmentBatchSummaryDto } from '../enrollments/enrolment-batch/enrolment-batch-response.dto';
import {
  batchRow,
  input,
} from '../enrollments/enrolment-batch/enrolment-batch.spec-helper';
import { enrolmentBatchSummary } from '../enrollments/enrolment-batch/enrolment-batch-response.dto';

const bindings = {
  create: 'POST /api/v1/enrolment-batches',
  commit: 'POST /api/v1/enrolment-batches/:batchId/commit',
  get: 'GET /api/v1/enrolment-batches/:batchId',
  items: 'GET /api/v1/enrolment-batches/:batchId/items',
  cancel: 'POST /api/v1/enrolment-batches/:batchId/cancel',
};

describe('BP-ENROLMENT-BATCH-001 catalogue: separate exact bindings, bounded effects and independent capability', () => {
  it('each controller binding has one valid independent business entry, without enabling a release', () => {
    const entries = RELEASE_CATALOGUE_ENTRIES.filter(
      (entry) => entry.requirement_id === 'BP-ENROLMENT-BATCH-001',
    );
    expect(entries).toHaveLength(5);
    expect(entries.map((entry) => entry.binding).sort()).toEqual(
      Object.values(bindings).sort(),
    );
    const reflector = new Reflector();
    expect(
      reflector.get(SCHOOL_CAPABILITY_KEY, EnrolmentBatchController),
    ).toEqual(['BP-ENROLMENT-BATCH-001']);
    for (const [name, binding] of Object.entries(bindings)) {
      const handler =
        EnrolmentBatchController.prototype[
          name as keyof EnrolmentBatchController
        ];
      const verb =
        RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler) as number];
      const base: string = Reflect.getMetadata(
        PATH_METADATA,
        EnrolmentBatchController,
      );
      const path: string = Reflect.getMetadata(PATH_METADATA, handler);
      expect(`${verb} /api/v1/${base}${path === '/' ? '' : `/${path}`}`).toBe(
        binding,
      );
      const entry = entries.find((row) => row.binding === binding);
      expect(entry).toBeDefined();
      if (!entry) throw new Error('Missing catalogue entry');
      expect(validateCatalogueEntry(entry)).toEqual([]);
      expect(entry.operation_class).toBe('BUSINESS_HTTP');
      expect(entry.acceptance_ids).toEqual(['BP-ENROLMENT-BATCH-AC-001']);
      expect(entry.gates).toContain('school-capability');
      expect(entry.gates).toContain('tenant-school-predicate');
      expect(entry.gates).toContain('manifest-admission');
    }
    expect(
      entries.find((entry) => entry.binding === bindings.create),
    ).toMatchObject({
      effect_class: 'BOUNDED_GRAPH',
      effect_bound: 1500,
      idempotency: 'INTENT_ID',
    });
    expect(
      entries.find((entry) => entry.binding === bindings.commit),
    ).toMatchObject({
      effect_class: 'BOUNDED_GRAPH',
      effect_bound: 100,
      idempotency: 'INTENT_ID',
    });
  });

  it('the global input pipe rejects a file, authority injection, placement and malformed shared membership fields', async () => {
    const pipe = new BrightPathValidationPipe();
    await expect(
      pipe.transform(input, {
        type: 'body',
        metatype: EnrolmentBatchCreateDto,
      }),
    ).resolves.toMatchObject(input);
    for (const extra of [
      { file: 'roster.csv' },
      { tenant_id: 'foreign' },
      { grade_level_id: 'placement' },
      { effective_from: 'not-a-date' },
      { organization_id: 'not-a-uuid' },
    ]) {
      await expect(
        pipe.transform(
          { ...input, ...extra },
          { type: 'body', metatype: EnrolmentBatchCreateDto },
        ),
      ).rejects.toThrow();
    }
  });

  it('projects exact row-55 response fields, including all counters and no legacy academic-year placeholder', () => {
    const summary = enrolmentBatchSummary(
      batchRow() as Parameters<typeof enrolmentBatchSummary>[0],
    );
    expect(undeclaredResponseKeys(EnrolmentBatchSummaryDto, summary)).toEqual(
      [],
    );
    expect(projectResponse(EnrolmentBatchSummaryDto, summary)).toEqual(summary);
    expect(summary).not.toHaveProperty('academic_year_id');
  });
});
