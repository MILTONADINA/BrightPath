/**
 * One intent id for one content and person (feature 31, rule 16). It outlives the
 * dialog, so a step-up, a lost answer or an undone edit sends the same intent.
 */
const intents = new Map<string, string>();

export function intentFor(parts: readonly (string | number)[]): string {
  const key = JSON.stringify(parts);
  let intent = intents.get(key);
  if (!intent) {
    intent = crypto.randomUUID();
    intents.set(key, intent);
  }
  return intent;
}
