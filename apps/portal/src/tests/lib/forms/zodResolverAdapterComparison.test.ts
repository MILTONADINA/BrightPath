/**
 * Side-by-side proof of the Zod 4 resolver mismatch.
 *
 * The locked `@hookform/resolvers` 4.x `zodResolver` recognises a validation
 * failure only by Zod 3's `error.errors` array. Zod 4 reports `error.issues`,
 * so the old adapter rethrows the ZodError instead of returning field errors.
 * `zodFormResolver` maps the same failure to field errors.
 */
import { describe, it, expect } from 'vitest';
// eslint-disable-next-line no-restricted-imports -- this test deliberately exercises the banned adapter to prove why zodFormResolver replaces it.
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ResolverOptions } from 'react-hook-form';
import { zodFormResolver } from '@/lib/forms/zodFormResolver';

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  age: z.number().min(18, 'Must be an adult'),
});
type Values = { name: string; age: number };

const options: ResolverOptions<Values> = {
  fields: {},
  shouldUseNativeValidation: false,
  criteriaMode: 'firstError',
  names: ['name', 'age'],
};

describe('zodResolver vs zodFormResolver on a Zod 4 schema', () => {
  it('the installed Zod is version 4 (issues, no errors array)', () => {
    const result = schema.safeParse({ name: '', age: 1 });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(Array.isArray(result.error.issues)).toBe(true);
    expect(Reflect.get(result.error, 'errors')).toBeUndefined();
  });

  it('the old zodResolver rejects with the raw ZodError instead of returning field errors', async () => {
    const resolver = zodResolver(schema);
    await expect(resolver({ name: '', age: 1 }, undefined, options)).rejects.toBeInstanceOf(z.ZodError);
  });

  it('zodFormResolver returns field errors for the same invalid value', async () => {
    const resolver = zodFormResolver<Values>(schema);
    const result = await resolver({ name: '', age: 1 }, undefined, options);
    expect(result.values).toEqual({});
    expect(result.errors.name?.message).toBe('Name is required');
    expect(result.errors.age?.message).toBe('Must be an adult');
  });
});
