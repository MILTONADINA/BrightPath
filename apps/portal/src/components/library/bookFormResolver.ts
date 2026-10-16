import { toNestErrors, validateFieldsNatively } from '@hookform/resolvers';
import { appendErrors, type FieldError, type Resolver } from 'react-hook-form';
import type { z } from 'zod';
import { bookSchema } from './bookSchema';

export type BookFormValues = z.infer<typeof bookSchema>;
// The price preprocessor accepts external values; this form's input is text.
export type BookFormInput = Omit<z.input<typeof bookSchema>, 'price'> & { price?: string };

// The locked resolvers 4.x adapter reads Zod 3's `errors`. Zod 4 exposes
// `issues`; retain field errors and the schema's transformed submit values.
export const bookFormResolver: Resolver<BookFormInput, undefined, BookFormValues> =
  async (values, _context, options) => {
    const result = await bookSchema.safeParseAsync(values);
    if (result.success) {
      if (options.shouldUseNativeValidation) validateFieldsNatively({}, options);
      return { values: result.data, errors: {} };
    }
    const errors: Record<string, FieldError> = {};
    for (const issue of result.error.issues) {
      const name = issue.path.join('.');
      errors[name] ??= { type: issue.code, message: issue.message };
      if (!options.shouldUseNativeValidation && options.criteriaMode === 'all') {
        errors[name] = { ...errors[name], ...appendErrors(name, true, errors, issue.code, issue.message) };
      }
    }
    return { values: {}, errors: toNestErrors(errors, options) };
  };
