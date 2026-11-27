// INV-VERIFY-024-CLASS: Enumerates every feature-09 DTO file and asserts each mutation-shaped DTO class carries intent_id.
import { readdirSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  evaluateQuietHours,
  isValidTimeZone,
  localMinuteOfDay,
  minuteInWindow,
  QUIET_HOURS_POLICY_INVALID,
  QUIET_HOURS_POLICY_NOT_SIGNED,
  type QuietHoursPolicy,
} from './comm-quiet-hours.helper';
import {
  addExactCost,
  costFitsBudget,
  parseProviderCost,
  toExactMinorUnits,
  totalsByCurrency,
} from './comm-channel-cost.helper';
import {
  COMM_SIGNAL_CATALOGUE,
  evaluateCommSignals,
} from './comm-signal-catalogue';

/**
 * features/feature-09 FR-026 (BP-GLOBAL-AC-013): the cross-cutting obligations the
 * implementation must meet so the LB-06 review can settle each PENDING cell without
 * rework. AC-004 one intent_id per mutation; AC-006 quiet hours in the school time
 * zone and exact minor-unit cost with currency; AC-007 minimised previews; AC-011
 * signals with owner, threshold and runbook. Written, not run (owner order
 * 2026-11-10). The structural cases read the source tree, so a new mutation DTO or
 * provider call site that skips an obligation fails here.
 */

const COMM_DIR = resolve(__dirname, '..');
const DTO_DIR = join(COMM_DIR, 'dto');

function read(relative: string): string {
  return readFileSync(join(COMM_DIR, relative), 'utf8');
}

/**
 * Class name -> class body text for every exported class of a source file. A class
 * that extends another class of the same file carries the members it inherits, so
 * the body includes every ancestor's body (a shared step base declares intent_id once).
 */
function classes(source: string): Map<string, string> {
  const pattern = /(export )?class (\w+)(?: extends (\w+))?/g;
  const marks = [...source.matchAll(pattern)];
  const own = new Map<
    string,
    { body: string; parent?: string; exported: boolean }
  >();
  marks.forEach((m, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].index : source.length;
    own.set(m[2], {
      body: source.slice(m.index, end),
      parent: m[3],
      exported: Boolean(m[1]),
    });
  });
  const out = new Map<string, string>();
  for (const [name, entry] of own) {
    if (!entry.exported) continue;
    let body = entry.body;
    const seen = new Set([name]);
    let parent = entry.parent;
    while (parent && own.has(parent) && !seen.has(parent)) {
      seen.add(parent);
      body += own.get(parent)!.body;
      parent = own.get(parent)!.parent;
    }
    out.set(name, body);
  }
  return out;
}

const carriesIntent = (body: string) => /\bintent_id[!?]?\s*:/.test(body);

/**
 * Legacy prototype DTO files. API Requirements: "Legacy prototype routes are not part
 * of this contract." They are excluded by name, so a new feature-09 file is checked.
 */
const LEGACY_PROTOTYPE_DTO_FILES = new Set([
  'automation-workflow.dto.ts',
  'comm-announcements.dto.ts',
  'comm-approval.dto.ts',
  'comm-broadcast.dto.ts',
  'comm-extended-messages.dto.ts',
  'comm-message-list.dto.ts',
  'comm-message-stats.dto.ts',
  'comm-messages.dto.ts',
  'comm-notifications.dto.ts',
  'comm-role-permission.dto.ts',
  'comm-settings.dto.ts',
  'comm-templates.dto.ts',
  'communication-list-query.dto.ts',
  'communication-operational-permission-response.dto.ts',
  'communication-page-query.dto.ts',
  'communications.dto.ts',
  'create-message.dto.ts',
  'setup-templates.dto.ts',
]);

/** Provider-originated bodies: idempotent by the provider's own event reference. */
const PROVIDER_ORIGINATED = new Map([
  ['CommProviderCallbackBodyDto', 'replay key (provider, account, event_ref)'],
]);

const READ_SHAPE =
  /(Response|Query|Result|Params|Item|Summary|State|Rendered|Page|Meta)Dto$/;
const MUTATION_SHAPE =
  /(Create|Set|Establish|Change|Block|Lift|Enqueue|Triage|Decision|Appeal|Outcome|Restrict|Restor|Retract|Edit|Send|Ack|Activate|Dispatch|Incident|Escalate|Cancel|Close|Report|Hold|Preference)/;

/** The feature-09 mutation DTOs named by the API Requirements and the built rows. */
const NAMED_MUTATION_DTOS: Array<[string, string]> = [
  ['comm-outbox.dto.ts', 'CommOutboxEnqueueDto'],
  ['comm-preference.dto.ts', 'CommPreferenceSetDto'],
  ['comm-recipient-link.dto.ts', 'EstablishRecipientLinkDto'],
  ['comm-recipient-link.dto.ts', 'ChangeRecipientLinkDto'],
  ['user-block.dto.ts', 'BlockUserDto'],
  ['user-block.dto.ts', 'LiftUserBlockDto'],
  ['message-report.dto.ts', 'CreateMessageReportDto'],
  ['evidence-hold.dto.ts', 'CreateEvidenceHoldDto'],
  ['comm-moderation.dto.ts', 'CommModerationTriageDto'],
  ['comm-moderation.dto.ts', 'CommModerationDecisionDto'],
  ['comm-moderation.dto.ts', 'CommModerationAppealDto'],
  ['comm-moderation.dto.ts', 'CommModerationAppealOutcomeDto'],
  ['communication-preview-check.dto.ts', 'CreatePreviewCheckDto'],
  ['communication-locale.dto.ts', 'CreateLocaleTemplateDto'],
  ['communication-locale.dto.ts', 'ActivateLanguageDto'],
];

describe('FR-026', () => {
  describe('AC-004 one intent_id per send, dispatch and moderation step', () => {
    it.each(NAMED_MUTATION_DTOS)('%s %s carries intent_id', (file, name) => {
      const body = classes(readFileSync(join(DTO_DIR, file), 'utf8')).get(name);
      expect(body).toBeDefined();
      expect(carriesIntent(body!)).toBe(true);
    });

    it.each(NAMED_MUTATION_DTOS)(
      'behaviour: %s %s refuses a body without a well-formed intent_id',
      (file, name) => {
        // Load the real DTO class the requirement row names.
        const loaded: Record<string, unknown> = jest.requireActual(
          join(DTO_DIR, file),
        );
        const Dto = loaded[name];
        expect(typeof Dto).toBe('function');
        if (typeof Dto !== 'function') return;
        const missing = validateSync(plainToInstance(Dto, {})).map(
          (e) => e.property,
        );
        expect(missing).toContain('intent_id');
        const malformed = validateSync(
          plainToInstance(Dto, { intent_id: 'not-a-uuid' }),
        ).map((e) => e.property);
        expect(malformed).toContain('intent_id');
      },
    );

    it('every mutation-shaped DTO class in a feature-09 DTO file carries intent_id', () => {
      const missing: string[] = [];
      for (const file of readdirSync(DTO_DIR)) {
        if (!file.endsWith('.dto.ts') || LEGACY_PROTOTYPE_DTO_FILES.has(file))
          continue;
        for (const [name, body] of classes(
          readFileSync(join(DTO_DIR, file), 'utf8'),
        )) {
          if (READ_SHAPE.test(name) || !MUTATION_SHAPE.test(name)) continue;
          if (PROVIDER_ORIGINATED.has(name)) continue;
          if (!carriesIntent(body)) missing.push(`${file}:${name}`);
        }
      }
      expect(missing).toEqual([]);
    });

    /** Non-test source files of the feature-09 tree (no DTOs, controllers or specs). */
    function consumerSources(dir: string, out: string[] = []): string[] {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) consumerSources(full, out);
        else if (
          entry.name.endsWith('.ts') &&
          !/\.(spec|dto|controller)\.ts$/.test(entry.name) &&
          !entry.name.includes('spec-helper')
        )
          out.push(full);
      }
      return out;
    }

    it.each(NAMED_MUTATION_DTOS)(
      'GBFIX-F5-consumed: %s %s intent_id is read by the code that performs the mutation',
      (_file, name) => {
        const readers = consumerSources(COMM_DIR).filter((full) => {
          const source = readFileSync(full, 'utf8');
          return (
            new RegExp(`\\b${name}\\b`).test(source) &&
            /\b(dto|input|body)\.intent_id\b/.test(source)
          );
        });
        expect(readers.length).toBeGreaterThan(0);
      },
    );

    it('the provider-originated callback body is exempt only because it carries its replay key', () => {
      const body = classes(read('dto/comm-provider-callback.dto.ts')).get(
        'CommProviderCallbackBodyDto',
      )!;
      expect(body).toMatch(/\bevent_ref!\s*:/);
      expect(body).toMatch(/\baccount_ref!\s*:/);
    });
  });

  describe('AC-007 previews go through communication-preview-minimisation.helper.ts', () => {
    const HELPER =
      /from '(\.\.\/)*(\.\/)?communication-preview-minimisation\.helper'/;
    const PREVIEW_SURFACES = [
      'outbox/comm-outbox.service.ts',
      'sms/sms.service.ts',
      'communications-email-relay.helper.ts',
      'communication-preview-check.service.ts',
    ];

    it.each(PREVIEW_SURFACES)(
      '%s imports the helper and refuses sensitive categories',
      (file) => {
        const source = read(file);
        expect(source).toMatch(HELPER);
        expect(source).toMatch(/findSensitivePreviewCategories\(/);
      },
    );

    /** A provider call site whose body was minimised upstream names that upstream. */
    const UPSTREAM: Record<string, string> = {
      'outbox/comm-outbox-effect.helper.ts': 'outbox/comm-outbox.service.ts',
      'sms/sms-sender.service.ts': 'sms/sms.service.ts',
      // The per-recipient provider send extracted from sms-sender.service.ts (god-file cap).
      'sms/sms-sender-provider-send.helper.ts': 'sms/sms.service.ts',
      'sms/sms-provider-adapter.ts': 'sms/sms.service.ts',
    };

    function walk(dir: string, out: string[] = []): string[] {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) walk(full, out);
        else if (
          entry.name.endsWith('.ts') &&
          !entry.name.endsWith('.spec.ts') &&
          !entry.name.includes('spec-helper')
        )
          out.push(full);
      }
      return out;
    }

    it('every provider dispatch call site is the helper user or names a minimising upstream', () => {
      const unaccounted: string[] = [];
      for (const full of walk(COMM_DIR)) {
        const source = readFileSync(full, 'utf8');
        if (!/dispatchThroughAdapter\(/.test(source)) continue;
        const relative = full.slice(COMM_DIR.length + 1);
        if (HELPER.test(source)) continue;
        const upstream = UPSTREAM[relative];
        if (!upstream || !HELPER.test(read(upstream)))
          unaccounted.push(relative);
      }
      expect(unaccounted).toEqual([]);
    });
  });

  describe('AC-006 quiet hours are evaluated in the school time zone', () => {
    const nightly = (timezone: string): QuietHoursPolicy => ({
      version: 1,
      window_kind: 'daily',
      start_minute: 22 * 60,
      end_minute: 6 * 60,
      timezone,
    });
    // 21:30 UTC is 00:30 in Nairobi (UTC+3) and 21:30 in UTC.
    const now = new Date('2026-11-12T21:30:00.000Z');

    it('defers in the school zone where it is night, and resumes at the local window end', () => {
      const decision = evaluateQuietHours(nightly('Africa/Nairobi'), now);
      expect(decision).toEqual({
        kind: 'defer',
        resumeAt: new Date('2026-11-13T03:00:00.000Z'),
      });
    });

    it('dispatches the same instant for a school whose zone is outside the window', () => {
      expect(evaluateQuietHours(nightly('UTC'), now)).toEqual({
        kind: 'dispatch',
      });
    });

    it('suppresses with no signed policy and never defaults a window or zone', () => {
      expect(evaluateQuietHours(null, now)).toEqual({
        kind: 'suppress',
        reason: QUIET_HOURS_POLICY_NOT_SIGNED,
      });
    });

    it('suppresses an unresolvable zone or a malformed window', () => {
      expect(evaluateQuietHours(nightly('Mars/Olympus'), now)).toEqual({
        kind: 'suppress',
        reason: QUIET_HOURS_POLICY_INVALID,
      });
      expect(
        evaluateQuietHours({ ...nightly('UTC'), start_minute: 1440 }, now),
      ).toMatchObject({ kind: 'suppress' });
      expect(
        evaluateQuietHours({ ...nightly('UTC'), window_kind: 'weekly' }, now),
      ).toMatchObject({ kind: 'suppress' });
    });

    it("dispatches under the school's explicitly signed value 'none'", () => {
      expect(
        evaluateQuietHours(
          {
            version: 1,
            window_kind: 'none',
            start_minute: null,
            end_minute: null,
            timezone: 'Africa/Lagos',
          },
          now,
        ),
      ).toEqual({ kind: 'dispatch' });
    });

    it('handles windows inside one day and across midnight', () => {
      expect(minuteInWindow(23 * 60, 22 * 60, 6 * 60)).toBe(true);
      expect(minuteInWindow(5 * 60, 22 * 60, 6 * 60)).toBe(true);
      expect(minuteInWindow(6 * 60, 22 * 60, 6 * 60)).toBe(false);
      expect(minuteInWindow(13 * 60, 12 * 60, 14 * 60)).toBe(true);
      expect(minuteInWindow(14 * 60, 12 * 60, 14 * 60)).toBe(false);
    });

    it('reads the local wall clock of the named zone', () => {
      expect(localMinuteOfDay(now, 'Africa/Nairobi')).toBe(30);
      expect(localMinuteOfDay(now, 'Africa/Lagos')).toBe(22 * 60 + 30);
      expect(isValidTimeZone('Africa/Addis_Ababa')).toBe(true);
      expect(isValidTimeZone('')).toBe(false);
    });
  });

  describe('AC-006 channel cost is exact minor units with currency', () => {
    it('converts an exact major amount to integer minor units', () => {
      expect(toExactMinorUnits('0.8000', 'KES')?.minor.toString()).toBe('80');
      expect(toExactMinorUnits('5', 'JPY')?.minor.toString()).toBe('5');
      expect(toExactMinorUnits('1.250', 'KWD')?.minor.toString()).toBe('1250');
    });

    it('refuses an amount finer than the minor unit rather than rounding it', () => {
      expect(toExactMinorUnits('0.805', 'KES')).toBeNull();
      expect(toExactMinorUnits('5.5', 'JPY')).toBeNull();
    });

    it('refuses an unknown currency, a negative amount and a malformed report', () => {
      expect(toExactMinorUnits('1.00', 'XQZ')).toBeNull();
      expect(toExactMinorUnits('-1.00', 'KES')).toBeNull();
      expect(parseProviderCost('0.80')).toBeNull();
      expect(parseProviderCost(undefined)).toBeNull();
      expect(parseProviderCost('KES 1e3')).toBeNull();
    });

    it('parses provider reports with the currency first or last', () => {
      expect(parseProviderCost('KES 0.8000')).toMatchObject({
        currency: 'KES',
      });
      expect(parseProviderCost('0.80 NGN')?.minor.toString()).toBe('80');
    });

    it('never adds or compares across currencies', () => {
      const kes = toExactMinorUnits('1.00', 'KES')!;
      const ngn = toExactMinorUnits('1.00', 'NGN')!;
      expect(() => addExactCost(kes, ngn)).toThrow(
        'COMM_COST_CURRENCY_MISMATCH',
      );
      expect(addExactCost(kes, kes).minor.toString()).toBe('200');
      expect(costFitsBudget(kes, ngn)).toBe(false);
      expect(costFitsBudget(kes, toExactMinorUnits('2.00', 'KES'))).toBe(true);
    });

    it('totals per currency and counts unverified costs separately', () => {
      const { totals, unverified } = totalsByCurrency([
        { cost_minor: '80', cost_currency: 'KES' },
        { cost_minor: '20', cost_currency: 'KES' },
        { cost_minor: '500', cost_currency: 'NGN' },
        { cost_minor: null, cost_currency: null },
      ]);
      expect(totals.get('KES')?.toString()).toBe('100');
      expect(totals.get('NGN')?.toString()).toBe('500');
      expect(totals.size).toBe(2);
      expect(unverified).toBe(1);
    });
  });

  describe('AC-011 signals carry owner, threshold and runbook', () => {
    it('declares the four provisional signals with their thresholds', () => {
      const byId = new Map(COMM_SIGNAL_CATALOGUE.map((s) => [s.id, s]));
      expect(byId.get('COMM-SIG-INDETERMINATE-PAID')).toMatchObject({
        threshold: 3600,
        unit: 'seconds',
        severity: 'page',
      });
      expect(byId.get('COMM-SIG-INDETERMINATE-UNPAID')).toMatchObject({
        threshold: 86400,
        unit: 'seconds',
        severity: 'page',
      });
      expect(byId.get('COMM-SIG-OUTBOX-AGE')).toMatchObject({
        threshold: 600,
        unit: 'seconds',
        severity: 'ticket',
      });
      expect(byId.get('COMM-SIG-UNTRIAGED-REPORTS')).toMatchObject({
        threshold: 2,
        unit: 'school_days',
      });
    });

    it('reads an unmeasured signal as unknown, never ok', () => {
      const readings = evaluateCommSignals({ 'COMM-SIG-OUTBOX-AGE': 601 });
      const byId = new Map(readings.map((r) => [r.id, r]));
      expect(byId.get('COMM-SIG-OUTBOX-AGE')?.status).toBe('firing');
      expect(byId.get('COMM-SIG-INDETERMINATE-PAID')?.status).toBe('unknown');
      expect(
        evaluateCommSignals({ 'COMM-SIG-OUTBOX-AGE': 599 })[2].status,
      ).toBe('ok');
    });
  });
});
