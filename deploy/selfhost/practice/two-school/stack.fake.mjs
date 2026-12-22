// Unit-test double only. Never a binding for a served practice journey.
const DAY = 24 * 60 * 60 * 1000;
export function fakeStack({ fault } = {}) {
  let instant = Date.parse('2026-01-01T00:00:00Z');
  let sequence = 0;
  const people = new Map();
  const schools = new Map();
  const attempts = new Map();
  const records = new Map();
  const seen = new Set();
  const events = new Map();
  const transcript = [];
  const allocate = (prefix) => `${prefix}-${++sequence}`;
  const access = (school) => {
    if (instant < school.trialEnd) return 'trial';
    if (school.paidEnd && instant < school.paidEnd) return 'paid';
    if (school.paidEnd && instant < school.paidEnd + 14 * DAY) return 'grace';
    return 'read-only';
  };
  const snapshot = (school) => ({
    tenantId: school.tenantId, schoolId: school.schoolId,
    access: access(school), guardAccess: access(school),
    cacheUntil: Math.min(instant + 1000, school.trialEnd),
    trialStart: school.trialStart, trialEnd: school.trialEnd,
    paidStart: school.paidStart ?? null, paidEnd: school.paidEnd ?? null,
    graceEnd: school.paidEnd ? school.paidEnd + 14 * DAY : null,
    verifiedPayments: school.verifiedPayments,
  });
  const simulators = Object.fromEntries(['mpesa-simulator', 'stripe-simulator'].map((provider) => [provider, {
    async deliver({ attempt, outcome }) {
      const event = { id: allocate('event'), attemptId: attempt.id, outcome, provider };
      events.set(event.id, event);
      transcript.push({ operation: 'simulator', body: structuredClone(event) });
      return event;
    },
  }]));
  return {
    transcript, simulators,
    async call(operation, { session, body }) {
      transcript.push({ operation, session, body: structuredClone(body) });
      const school = schools.get(session);
      let result;
      switch (operation) {
        case 'describe':
          result = { runtime: 'practice', database: schools.size ? 'nonempty' : 'empty',
            clock: 'stack-test-clock', providers: Object.keys(simulators) };
          break;
        case 'clockRead': result = instant; break;
        case 'clockSet':
          if (body.instant < instant) throw new Error('CLOCK_BACKWARDS');
          instant = body.instant;
          result = { instant };
          break;
        case 'register': {
          const registration = allocate('person');
          people.set(registration, { email: body.email, confirmed: false });
          result = registration;
          break;
        }
        case 'receiveConfirmation': result = { registration: body.registration, challenge: 'mail-proof-1' }; break;
        case 'confirm': {
          if (body.proof.registration !== body.registration) throw new Error('PROOF_MISMATCH');
          people.get(body.registration).confirmed = true;
          result = { session: { person: body.registration } };
          break;
        }
        case 'openSchool': {
          if (!people.get(session.person)?.confirmed) throw new Error('EMAIL_NOT_CONFIRMED');
          const opened = { tenantId: allocate('tenant'), schoolId: allocate('school'),
            country: body.country, trialStart: instant, trialEnd: instant + 30 * DAY,
            policyVersion: 'practice-offer-1', verifiedPayments: 0 };
          schools.set(session, opened);
          result = structuredClone(opened);
          break;
        }
        case 'snapshot': result = snapshot(school); break;
        case 'writeRecord':
          if (access(school) === 'read-only') result = { refused: 'READ_ONLY' };
          else {
            result = { id: allocate('record'), tenantId: school.tenantId, schoolId: school.schoolId,
              kind: body.kind ?? 'attendance', dependsOn: body.dependsOn ?? [], value: body.value };
            records.set(result.id, structuredClone(result));
          }
          break;
        case 'readRecord':
        case 'patchRecord': {
          const record = records.get(body.id);
          if (!record || record.tenantId !== school.tenantId || record.schoolId !== school.schoolId) {
            result = { refused: 'SCOPE_DENIED' };
          } else if (operation === 'patchRecord') {
            if (access(school) === 'read-only') result = { refused: 'READ_ONLY' };
            else { record.value = body.value; result = structuredClone(record); }
          } else result = structuredClone(record);
          break;
        }
        case 'listRecords':
        case 'exportRecords':
          result = [...records.values()].filter((record) => record.tenantId === school.tenantId && record.schoolId === school.schoolId);
          result = structuredClone(result);
          break;
        case 'requestSecondTrial': result = { refused: 'TRIAL_ALREADY_USED' }; break;
        case 'quote':
          result = { id: allocate('quote'), priceVersion: 'price-1', regionVersion: 'region-1',
            country: school.country, activeStudents: 0, amountMinor: 100,
            provider: school.country === 'KE' ? 'mpesa-simulator' : 'stripe-simulator' };
          break;
        case 'checkout': {
          const attempt = { id: allocate('attempt'), quoteId: body.quoteId };
          attempts.set(attempt.id, school);
          result = attempt;
          break;
        }
        case 'providerCallback': {
          const event = events.get(body.event.id);
          if (!event || event.provider !== body.provider) throw new Error('SIMULATOR_EVENT_REQUIRED');
          const target = attempts.get(event.attemptId);
          if (event.outcome === 'succeeded' && !seen.has(event.id)) {
            target.verifiedPayments++;
            target.paidStart = Math.max(instant, target.trialEnd, target.paidEnd ?? 0);
            target.paidEnd = target.paidStart + 60 * DAY;
          }
          seen.add(event.id);
          result = { outcome: event.outcome };
          break;
        }
        default: throw new Error(`UNKNOWN_TEST_PORT:${operation}`);
      }
      return fault ? fault({ operation, session, body, result, schools, records, instant }) : result;
    },
  };
}

export function testFounders() {
  return ['KE', 'GH'].map((country, index) => ({
    email: `founder-${index}@example.invalid`, password: ['test', 'password', String(index)].join('-'),
    country, schoolName: `Practice school ${index}`, institutionType: 'primary',
  }));
}
