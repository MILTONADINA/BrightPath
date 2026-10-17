import { describe, expect, it } from 'vitest';
import { bookFormResolver, type BookFormInput } from '@/components/library/bookFormResolver';

const input: BookFormInput = {
  title: 'School Atlas', author: 'A. Author', category: 'Geography',
  total_copies: '3', publication_year: '2025', price: '123.45',
};

describe('book form Zod 4 validation', () => {
  it('submits transformed quantities and years with exact money unchanged', async () => {
    const result = await bookFormResolver(input, undefined, { fields: {}, shouldUseNativeValidation: false });
    expect(result.errors).toEqual({});
    expect(result.values).toEqual({ ...input, total_copies: 3, publication_year: 2025 });
  });

  it('returns field errors for invalid input instead of throwing a Zod error', async () => {
    const result = await bookFormResolver({ ...input, title: '', price: '1.234' }, undefined, {
      fields: {}, shouldUseNativeValidation: false, criteriaMode: 'all',
    });
    expect(result.values).toEqual({});
    expect(result.errors.title?.message).toBe('Title is required');
    expect(result.errors.price?.message).toBe('Enter a price with at most 2 decimal places');
    expect(result.errors.title?.types).toEqual({ too_small: 'Title is required' });
  });
});
