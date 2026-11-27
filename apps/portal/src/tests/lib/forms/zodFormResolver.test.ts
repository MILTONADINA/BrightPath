/**
 * Unit tests for the Zod 4 react-hook-form adapter `zodFormResolver`.
 */
import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import type { FieldValues, ResolverOptions } from 'react-hook-form';
import { zodFormResolver } from '@/lib/forms/zodFormResolver';

function opts<T extends FieldValues>(
  overrides: Partial<ResolverOptions<T>> = {},
): ResolverOptions<T> {
  return { fields: {}, shouldUseNativeValidation: false, criteriaMode: 'firstError', ...overrides };
}

describe('zodFormResolver', () => {
  it('maps a nested object issue to a nested field error', async () => {
    const schema = z.object({ contact: z.object({ email: z.email('Enter a valid email') }) });
    const result = await zodFormResolver<{ contact: { email: string } }>(schema)(
      { contact: { email: 'nope' } },
      undefined,
      opts(),
    );
    expect(result.values).toEqual({});
    expect(result.errors.contact?.email?.message).toBe('Enter a valid email');
    expect(result.errors.contact?.email?.type).toBe('invalid_format');
  });

  it('maps an array item issue to that item index', async () => {
    const schema = z.object({
      items: z.array(z.object({ amount: z.number().positive('Amount must be positive') })),
    });
    const result = await zodFormResolver<{ items: { amount: number }[] }>(schema)(
      { items: [{ amount: 5 }, { amount: -1 }] },
      undefined,
      opts(),
    );
    expect(result.errors.items?.[0]).toBeUndefined();
    expect(result.errors.items?.[1]?.amount?.message).toBe('Amount must be positive');
  });

  it('puts a root-level refine issue (empty path) on errors.root', async () => {
    const schema = z
      .object({ start: z.number(), end: z.number() })
      .refine((v) => v.end > v.start, { message: 'End must be after start' });
    const result = await zodFormResolver<{ start: number; end: number }>(schema)(
      { start: 5, end: 1 },
      undefined,
      opts(),
    );
    expect(result.errors.root?.message).toBe('End must be after start');
    expect(result.errors.root?.type).toBe('custom');
  });

  it('lands a root-level refine message on formState.errors.root through useForm.handleSubmit', async () => {
    const schema = z
      .object({ start: z.number(), end: z.number() })
      .refine((v) => v.end > v.start, { message: 'End must be after start' });
    const onValid = vi.fn();
    const { result } = renderHook(() => {
      const form = useForm<{ start: number; end: number }>({
        resolver: zodFormResolver(schema),
        defaultValues: { start: 5, end: 1 },
      });
      // Reading errors during render subscribes the hook to error updates.
      return { form, rootError: form.formState.errors.root };
    });
    await act(async () => {
      await result.current.form.handleSubmit(onValid)();
    });
    expect(onValid).not.toHaveBeenCalled();
    expect(result.current.rootError?.message).toBe('End must be after start');
  });

  it('puts a root-level superRefine issue (empty path) on errors.root', async () => {
    const schema = z.object({ a: z.string() }).superRefine((_v, ctx) => {
      ctx.addIssue({ code: 'custom', message: 'Whole form is invalid' });
    });
    const result = await zodFormResolver<{ a: string }>(schema)({ a: 'x' }, undefined, opts());
    expect(result.errors.root?.message).toBe('Whole form is invalid');
  });

  it('keeps a refine issue that targets a field path on that field', async () => {
    const schema = z
      .object({ password: z.string(), confirm: z.string() })
      .refine((v) => v.password === v.confirm, { message: 'Passwords do not match', path: ['confirm'] });
    const result = await zodFormResolver<{ password: string; confirm: string }>(schema)(
      { password: 'a', confirm: 'b' },
      undefined,
      opts(),
    );
    expect(result.errors.confirm?.message).toBe('Passwords do not match');
    expect(result.errors.root).toBeUndefined();
  });

  it('awaits async refinements (failure and success)', async () => {
    const schema = z.object({
      username: z.string().refine(async (v) => v !== 'taken', { message: 'Username is taken' }),
    });
    const resolver = zodFormResolver<{ username: string }>(schema);
    const fail = await resolver({ username: 'taken' }, undefined, opts());
    expect(fail.errors.username?.message).toBe('Username is taken');
    const ok = await resolver({ username: 'free' }, undefined, opts());
    expect(ok.errors).toEqual({});
    expect(ok.values).toEqual({ username: 'free' });
  });

  it('returns the parsed OUTPUT values (transforms, coercion, defaults) on success', async () => {
    const schema = z.object({
      name: z.string().trim().transform((v) => v.toUpperCase()),
      age: z.coerce.number(),
      role: z.string().default('student'),
    });
    const result = await zodFormResolver<FieldValues, { name: string; age: number; role: string }>(schema)(
      { name: '  ada  ', age: '42' },
      undefined,
      opts(),
    );
    expect(result.errors).toEqual({});
    expect(result.values).toEqual({ name: 'ADA', age: 42, role: 'student' });
  });

  it('records only the first issue per field by default', async () => {
    const schema = z.object({ code: z.string().min(3, 'Too short').regex(/^\d+$/, 'Digits only') });
    const result = await zodFormResolver<{ code: string }>(schema)({ code: 'a' }, undefined, opts());
    expect(result.errors.code?.message).toBe('Too short');
    expect(result.errors.code?.types).toBeUndefined();
  });

  it("collects every issue per field in types when criteriaMode is 'all'", async () => {
    const schema = z.object({ code: z.string().min(3, 'Too short').regex(/^\d+$/, 'Digits only') });
    const result = await zodFormResolver<{ code: string }>(schema)(
      { code: 'a' },
      undefined,
      opts({ criteriaMode: 'all' }),
    );
    expect(result.errors.code?.message).toBe('Too short');
    expect(result.errors.code?.types).toEqual({ too_small: 'Too short', invalid_format: 'Digits only' });
  });

  it("concatenates same-code messages when criteriaMode is 'all'", async () => {
    const schema = z.object({
      pin: z.string().refine((v) => v.length === 4, 'Four digits').refine((v) => v.startsWith('1'), 'Must start with 1'),
    });
    const result = await zodFormResolver<{ pin: string }>(schema)(
      { pin: '0' },
      undefined,
      opts({ criteriaMode: 'all' }),
    );
    expect(result.errors.pin?.types).toEqual({ custom: ['Four digits', 'Must start with 1'] });
  });

  it('reports native validity when shouldUseNativeValidation is set', async () => {
    const setCustomValidity = vi.fn();
    const reportValidity = vi.fn();
    const ref = { name: 'name', setCustomValidity, reportValidity };
    const schema = z.object({ name: z.string().min(1, 'Name is required') });
    const resolver = zodFormResolver<{ name: string }>(schema);
    const fields = { name: { ref, name: 'name' } };
    await resolver({ name: '' }, undefined, opts({ shouldUseNativeValidation: true, fields }));
    expect(setCustomValidity).toHaveBeenCalledWith('Name is required');
    await resolver({ name: 'x' }, undefined, opts({ shouldUseNativeValidation: true, fields }));
    expect(setCustomValidity).toHaveBeenLastCalledWith('');
  });

  it('propagates a non-Zod exception thrown inside the schema', async () => {
    const boom = new Error('lookup service down');
    const schema = z.object({
      username: z.string().refine(async () => {
        throw boom;
      }),
    });
    await expect(
      zodFormResolver<{ username: string }>(schema)({ username: 'x' }, undefined, opts()),
    ).rejects.toBe(boom);
  });
});
