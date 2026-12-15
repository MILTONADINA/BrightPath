// The ordering boundary is shared by the served rehearsal and its offline tests.
export async function practiceFromZero({ preflight, publication, provision, school, cohort, onboarding, smoke }) {
  await preflight();
  await publication();
  const provisioned = await provision();
  await school(provisioned);
  await cohort(provisioned);
  const session = await onboarding(provisioned);
  if (!smoke) throw new Error('FIRST_SCHOOL_SMOKE_MISSING');
  await smoke({ provisioned, session });
}
