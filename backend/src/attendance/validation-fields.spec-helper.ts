/**
 * The typed VALIDATION.* failure's offending fields, as `path:constraint`
 * pairs. Lets a boundary test name the exact field and rule that refused a
 * forged body, so a rejection for an unrelated field cannot pass.
 */
export async function validationFields(
  attempt: Promise<unknown>,
): Promise<string[]> {
  const error = await attempt.then(
    () => {
      throw new Error('expected the validation pipe to reject');
    },
    (e: unknown) => e,
  );
  const body = (
    error as { getResponse(): { details: { fields: unknown[] } } }
  ).getResponse();
  return (body.details.fields as { path: string; constraint: string }[]).map(
    (f) => `${f.path}:${f.constraint}`,
  );
}
