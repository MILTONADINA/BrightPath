/** Each version carries its country's whole calendar, so the current version is
 * chosen before any date is matched. `$1` is the country and `$3` the reading
 * instant.
 */
export const currentVersionTerm = `version = (SELECT c.version FROM public.billing_term_calendars c
         WHERE c.country=$1 AND c.published_at <= $3
         ORDER BY c.published_at DESC, c.version DESC LIMIT 1)`;
