import { toNestErrors, validateFieldsNatively } from '@hookform/resolvers';
import {
  appendErrors,
  type FieldError,
  type FieldValues,
  type Resolver,
} from 'react-hook-form';
import type { z } from 'zod';

/**
 * Field name for an issue with an empty path (a root-level `refine` /
 * `superRefine` without `path`). react-hook-form keeps form-level errors on
 * `formState.errors.root`; no `<FormMessage />` renders it, so a form that
 * needs the message must read `errors.root` itself (or give the refine a path).
 */
export const ROOT_ERROR_NAME = 'root';

/** Accumulate same-code messages (criteriaMode 'all') like the upstream adapter. */
function mergeMessages(previous: unknown, message: string): string | string[] {
  if (typeof previous === 'string') return [previous, message];
  if (Array.isArray(previous)) return [...previous.map(String), message];
  return message;
}

/**
 * react-hook-form resolver for Zod 4 schemas.
 *
 * The locked `@hookform/resolvers` 4.x `zodResolver` recognises a validation
 * failure only by Zod 3's `error.errors` array. Zod 4 reports `error.issues`,
 * so that adapter rethrows the ZodError: `handleSubmit` rejects, no field
 * error is recorded and every `<FormMessage />` stays empty. This adapter maps
 * Zod 4 issues to field errors and returns the schema's parsed output.
 * Exceptions that are not validation failures (for example a throwing async
 * refinement) propagate unchanged.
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
    const allCriteria = !options.shouldUseNativeValidation && options.criteriaMode === 'all';
    const errors: Record<string, FieldError> = {};
    for (const issue of result.error.issues) {
      const name = issue.path.length ? issue.path.map(String).join('.') : ROOT_ERROR_NAME;
      errors[name] ??= { type: issue.code, message: issue.message };
      if (allCriteria) {
        const message = mergeMessages(errors[name].types?.[issue.code], issue.message);
        errors[name] = {
          ...errors[name],
          ...appendErrors(name, true, errors, issue.code, message),
        };
      }
    }
    return { values: {}, errors: toNestErrors(errors, options) };
  };
}
