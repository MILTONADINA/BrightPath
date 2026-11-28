/**
 * Provider port for reminder delivery (FR-019). The reminder service depends only
 * on this interface. Live providers are out of scope for this round, so the module
 * binds the sandbox adapter, which never leaves the process and holds no keys.
 */
export const RESEARCH_REMINDER_PROVIDER = Symbol('RESEARCH_REMINDER_PROVIDER');

export type ReminderDeliveryOutcome = 'delivered' | 'failed';

export interface ResearchReminderProvider {
  send(input: {
    reminderId: string;
    recipientUserId: string;
    dueWork: string;
  }): Promise<ReminderDeliveryOutcome>;
}

/** Sandbox adapter: accepts every reminder. No network, no credentials. */
export class SandboxResearchReminderProvider implements ResearchReminderProvider {
  send(): Promise<ReminderDeliveryOutcome> {
    return Promise.resolve('delivered');
  }
}
