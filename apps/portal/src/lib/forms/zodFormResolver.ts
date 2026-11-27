import { toNestErrors, validateFieldsNatively } from '@hookform/resolvers';
import {
  appendErrors,
  type FieldError,
  type FieldValues,
  type Resolver,
} from 'react-hook-form';
import type { z } from 'zod';

/**
 * react-hook-form resolver for Zod 4 schemas.
 *
 * The locked `@hookform/resolvers` 4.x `zodResolver` recognises a validation
 * failure only by Zod 3's `error.errors` array. Zod 4 reports `error.issues`,
 * so that adapter rethrows the ZodError: `handleSubmit` rejects, no field
 * error is recorded and every `<FormMessage />` stays empty. This adapter maps
 * Zod 4 issues to field errors and returns the schema's parsed output.
 *
 * `TFieldValues` is the form's value shape (inferred from `useForm<...>`);
 * the schema validates those values at runtime and yields `TOutput`.
 */
export function zodFormResolver<
  TFieldValues extends FieldValues,
  TOutput extends FieldValues = TFieldValues,
>(schema: z.ZodType<TOutput>): Resolver<TFieldValues, unknown, TOutput> {
  return async (values, _context, options) => {
    const result = await schema.safeParseAsync(values);
    if (result.success) {
      if (options.shouldUseNativeValidation) validateFieldsNatively({}, options);
      return { values: result.data, errors: {} };
    }
    const errors: Record<string, FieldError> = {};
    for (const issue of result.error.issues) {
      const name = issue.path.join('.');
      errors[name] ??= { type: issue.code, message: issue.message };
      if (!options.shouldUseNativeValidation && options.criteriaMode === 'all') {
        errors[name] = {
          ...errors[name],
          ...appendErrors(name, true, errors, issue.code, issue.message),
        };
      }
    }
    return { values: {}, errors: toNestErrors(errors, options) };
  };
}
