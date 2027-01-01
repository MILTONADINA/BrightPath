import { newIntent } from './institutionsApi';

type Intent = ReturnType<typeof newIntent>;

/**
 * One intent for one act on one school and one content: it outlives a step-up,
 * a lost answer, an undone edit and a change of school, until the act succeeds.
 */
const held = new Map<string, Intent>();

export function intentFor(act: string, organizationId: string, content: unknown) {
  const key = JSON.stringify([act, organizationId, content]);
  const intent = held.get(key) ?? newIntent();
  held.set(key, intent);
  return { intent, settle: () => held.delete(key) };
}
