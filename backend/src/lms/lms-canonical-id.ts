/**
 * PostgreSQL matches a uuid typed in any case, so an application comparison, a
 * chain key or a stored request must use one form. Lower case is that form.
 * Services apply it, so every caller is covered, not only the HTTP routes.
 */
export const canonicalLmsId = (id: string): string => id.toLowerCase();

export const sameLmsId = (a: string, b: string): boolean =>
  canonicalLmsId(a) === canonicalLmsId(b);
