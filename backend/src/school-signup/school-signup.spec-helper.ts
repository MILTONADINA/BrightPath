import type {
  SchoolSignupInput,
  SchoolSignupStore,
  SignupPolicy,
  SignupReplay,
  SignupResult,
  SignupScope,
  SignupTransaction,
  SignupTrialPort,
} from './school-signup.ports';

export const schoolInput: SchoolSignupInput = {
  name: 'Founders School',
  country_code: 'KE',
  institution_type: 'PRIMARY',
  topology: 'standalone',
  expected_student_count: 80,
};
type Fact = {
  subject: string;
  email: string;
  idempotencyKey: string;
  request: string;
  normalizedName: string;
  country: string;
  result: SignupResult;
};
export interface Connection {
  pending: string[];
}
/** Independent private write sets plus resource locks; not a global transaction mutex. */
export class SignupFake implements SchoolSignupStore<Connection> {
  facts: Fact[] = [];
  committed: string[] = [];
  emails = new Map([
    ['founder-a', 'a@example.test'],
    ['founder-b', 'b@example.test'],
  ]);
  decisions = new Set<string>();
  policy: SignupPolicy = {
    version: 1,
    maxSchoolsPerPerson: 1,
    maxSchoolsPerEmail: 1,
    duplicateNameAction: 'flag',
  };
  failAt = '';
  loseAcknowledgement = false;
  sequence = 0;
  beforeTrial: () => Promise<void> = () => Promise.resolve();
  readonly trial: SignupTrialPort<Connection> = {
    open: async (tx, input) => {
      this.step('trial');
      tx.pending.push(`trial:${input.tenantId}`);
      await this.beforeTrial();
      return {
        startsAt: new Date('2026-12-22T12:00:00Z'),
        endsAt: new Date('2027-01-21T12:00:00Z'),
      };
    },
  };
  private locks = new Map<string, Promise<void>>();
  private step(name: string): void {
    if (this.failAt === name) throw new Error(`injected:${name}`);
  }
  async transaction<T>(
    work: (tx: SignupTransaction<Connection>) => Promise<T>,
  ): Promise<T> {
    const connection: Connection = { pending: [] };
    const release: Array<() => void> = [];
    const ownFacts: Fact[] = [];
    const tx: SignupTransaction<Connection> = {
      connection,
      lock: async (resources) => {
        for (const resource of [...resources].sort()) {
          const previous = this.locks.get(resource) ?? Promise.resolve();
          let unlock = () => {};
          const current = new Promise<void>((resolve) => {
            unlock = resolve;
          });
          this.locks.set(resource, current);
          await previous;
          release.push(unlock);
        }
      },
      replay: (subject, idempotencyKey): Promise<SignupReplay | null> => {
        const fact = this.facts.find(
          (f) => f.subject === subject && f.idempotencyKey === idempotencyKey,
        );
        return Promise.resolve(
          fact ? { request: fact.request, result: fact.result } : null,
        );
      },
      policy: () => Promise.resolve(this.policy),
      counts: (subject, email) =>
        Promise.resolve({
          person: this.facts.filter((f) => f.subject === subject).length,
          email: this.facts.filter((f) => f.email === email).length,
        }),
      decision: (subject, _email, idempotencyKey) =>
        Promise.resolve(
          this.decisions.has(`${subject}:${idempotencyKey}`)
            ? 'decision-1'
            : null,
        ),
      duplicate: (name, country) =>
        Promise.resolve(
          this.facts.some(
            (f) => f.normalizedName === name && f.country === country,
          ),
        ),
      ownDuplicate: (subject, email, name, country) =>
        Promise.resolve(
          this.facts.some(
            (f) =>
              (f.subject === subject || f.email === email) &&
              f.normalizedName === name &&
              f.country === country,
          ),
        ),
      create: (_input): Promise<SignupScope> => {
        this.step('create');
        const suffix = ++this.sequence;
        const scope = {
          signupId: `signup-${suffix}`,
          tenantId: `tenant-${suffix}`,
          rootOrganizationId: `root-${suffix}`,
          organizationId: `leaf-${suffix}`,
          schoolId: `school-${suffix}`,
        };
        connection.pending.push(`school:${scope.tenantId}`);
        return Promise.resolve(scope);
      },
      bindFounder: (scope, subject) => {
        this.step('membership');
        connection.pending.push(`member:${subject}:${scope.tenantId}`);
        return Promise.resolve();
      },
      grantFounder: (scope, subject) => {
        this.step('grant');
        connection.pending.push(`grant:${subject}:${scope.tenantId}`);
        return Promise.resolve(`grant-${scope.signupId}`);
      },
      finish: (input) => {
        this.step('finish');
        ownFacts.push(input);
        return Promise.resolve();
      },
    };
    try {
      const result = await work(tx);
      this.committed.push(...connection.pending);
      this.facts.push(...ownFacts);
      if (this.loseAcknowledgement) {
        this.loseAcknowledgement = false;
        throw new Error('commit acknowledgement lost');
      }
      return result;
    } finally {
      release.reverse().forEach((unlock) => unlock());
    }
  }
}
