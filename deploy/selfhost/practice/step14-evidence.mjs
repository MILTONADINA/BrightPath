// Step-14 evidence shapes, shared by the smoke and its caller. Separate from first-school-smoke.mjs so
// rehearsal.mjs can load without the smoke file and keep its FIRST_SCHOOL_SMOKE_MISSING refusal.
/** The only stdout shapes this smoke prints. A caller forwards nothing else. */
export const STEP14_LINE =
  /^STEP14 (?:[a-z0-9-]{1,40} (?:PASS status=\d{3}|REFUSED status=\d{1,3} code=[A-Z][A-Z0-9_.-]{0,119}|GAP [a-z0-9-]{1,80} requirement=BP-[A-Z0-9-]{1,60} profile-line=\d{1,4} (?:enabled|excluded)|BLOCKED [a-z0-9-]{1,80})|verdict (?:PASS scope=[a-z0-9-]{1,80} gaps=\d{1,3}|FAIL at=[a-z0-9-]{1,40}(?: enabled-gaps=\d{1,3})?|NOT_REACHED at=[a-z0-9-]{1,40}))$/;
/** PASS needs the administrator at AAL2 in the provisioned tenant, the provisioned school read,
 * and one school write confirmed by an independent catalogued GET readback. */
export const STEP14_ACCEPTANCE = 'administrator-aal2-tenant-school-read-school-write-readback';

/** Step-14 evidence kept from untrusted child stdout: exact shapes only, and
 * never a line that contains a private value. */
export function step14Evidence(stdout, privateValues = []) {
  return String(stdout ?? '')
    .split('\n')
    .filter((line) => STEP14_LINE.test(line))
    .filter((line) => !privateValues.some((value) => value && line.includes(value)));
}
