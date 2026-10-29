import type { OpenAPIObject } from '@nestjs/swagger';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  applyExactlyOneIdentifier,
  EXACTLY_ONE_IDENTIFIER_SCHEMAS,
  EXACTLY_ONE_OF_EXTENSION,
} from './openapi-exactly-one-identifier';
import { double } from '../test/support/test-double';

describe('applyExactlyOneIdentifier', () => {
  it('publishes each exclusive identifier pair as x-exactly-one-of', () => {
    const document = double<OpenAPIObject>({
      components: { schemas: { ConfirmUploadDto: { type: 'object' } } },
    });
    applyExactlyOneIdentifier(document);
    expect(document.components?.schemas?.ConfirmUploadDto).toMatchObject({
      [EXACTLY_ONE_OF_EXTENSION]: ['reservationId', 'path'],
    });
  });

  it('never emits a oneOf, which the pinned Dart generator cannot compile', () => {
    const document = double<OpenAPIObject>({
      components: { schemas: { ConfirmUploadDto: { type: 'object' } } },
    });
    applyExactlyOneIdentifier(document);
    expect(document.components?.schemas?.ConfirmUploadDto).not.toHaveProperty(
      'oneOf',
    );
  });

  it('ignores a schema that is absent', () => {
    const document = { components: { schemas: {} } } as OpenAPIObject;
    expect(() => applyExactlyOneIdentifier(document)).not.toThrow();
  });

  it('is present in the exported openapi.json for every registered schema', () => {
    const exported = JSON.parse(
      readFileSync(resolve(__dirname, '../openapi.json'), 'utf8'),
    ) as { components: { schemas: Record<string, Record<string, unknown>> } };
    for (const [name, ids] of Object.entries(EXACTLY_ONE_IDENTIFIER_SCHEMAS)) {
      expect(
        exported.components.schemas[name][EXACTLY_ONE_OF_EXTENSION],
      ).toEqual([...ids]);
    }
  });
});
