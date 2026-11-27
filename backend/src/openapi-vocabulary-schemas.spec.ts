import type { OpenAPIObject } from '@nestjs/swagger';
import { APP_ROLES } from './auth/app-roles';
import { applyVocabularySchemas } from './openapi-vocabulary-schemas';

const blank = (): OpenAPIObject => ({
  openapi: '3.0.0',
  info: { title: 't', version: '1' },
  paths: {},
});

describe('applyVocabularySchemas', () => {
  it('publishes AppRole with exactly the APP_ROLES values', () => {
    const schema = applyVocabularySchemas(blank()).components?.schemas
      ?.AppRole as { type: string; enum: string[] };
    expect(schema.type).toBe('string');
    expect([...schema.enum].sort()).toEqual(
      [...new Set(Object.values(APP_ROLES))].sort(),
    );
  });

  it('keeps existing component schemas', () => {
    const doc = blank();
    doc.components = { schemas: { Other: { type: 'object' } } };
    const out = applyVocabularySchemas(doc);
    expect(out.components?.schemas?.Other).toEqual({ type: 'object' });
    expect(out.components?.schemas?.AppRole).toBeDefined();
  });
});
