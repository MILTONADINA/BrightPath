import type { DutyRuleRepository } from './duty-rules.types';

/** Only failures before handing an insert to the database release the key. */
export async function trackDutyWrite<T>(
  repo: DutyRuleRepository,
  run: (tracked: DutyRuleRepository) => Promise<T>,
): Promise<T> {
  let started = false;
  const tracked = Object.create(repo) as DutyRuleRepository;
  tracked.insertDraft = (input) => {
    started = true;
    return repo.insertDraft(input);
  };
  tracked.insertApproval = (input) => {
    started = true;
    return repo.insertApproval(input);
  };
  tracked.insertPublication = (input) => {
    started = true;
    return repo.insertPublication(input);
  };
  try {
    return await run(tracked);
  } catch (error) {
    if (!started && error instanceof Error)
      Object.assign(error, { provenNoEffect: true });
    throw error;
  }
}
