import { TertiaryAttendanceEvidenceStore } from './tertiary-attendance-evidence-flow.helper';
import { captureStoreExtension } from './tertiary-attendance-capture-flow.helper';
import { database } from './tertiary-attendance-prisma-components.spec-helper';
import {
  PrismaTertiaryAttendanceEvidenceStore,
  PrismaTertiaryAttendanceStore,
} from './tertiary-attendance-prisma-store.helper';
import { PrismaTertiaryAttendanceBatches } from './tertiary-attendance-prisma-batches.helper';
import { PrismaTertiaryAttendanceDecisions } from './tertiary-attendance-prisma-decisions.helper';
import { PrismaTertiaryAttendanceEvidence } from './tertiary-attendance-prisma-evidence.helper';
import { PrismaTertiaryAttendanceHistory } from './tertiary-attendance-prisma-history.helper';
import { PrismaTertiaryAttendanceNfc } from './tertiary-attendance-prisma-nfc.helper';
import { PrismaTertiaryAttendancePolicies } from './tertiary-attendance-prisma-policy.helper';
import { PrismaTertiaryAttendancePublication } from './tertiary-attendance-prisma-publication.helper';
import { PrismaTertiaryAttendanceReads } from './tertiary-attendance-prisma-reads.helper';
import { PrismaTertiaryAttendanceRoster } from './tertiary-attendance-prisma-roster.helper';
import { PrismaTertiaryAttendanceSignals } from './tertiary-attendance-prisma-signals.helper';
import { PrismaTertiaryAttendanceSources } from './tertiary-attendance-prisma-sources.helper';
import { DisabledTertiaryAttendanceStore } from './tertiary-attendance-store.port';

/** Abstract members do not exist at runtime; the refusing class lists them. */
const PORT = Object.getOwnPropertyNames(
  DisabledTertiaryAttendanceStore.prototype,
).filter((name) => name !== 'constructor');
const CAPTURE = [
  'captureSessionFacts',
  'commitCaptureRecord',
  'captureRecord',
  'appendCaptureCorrection',
];
const EVIDENCE = [
  'qrIssueContext',
  'appendQrResponse',
  'appendNfcReconciliation',
  'nfcCard',
  'revokeNfcCard',
];

const COMPONENTS = [
  PrismaTertiaryAttendanceBatches,
  PrismaTertiaryAttendanceDecisions,
  PrismaTertiaryAttendanceEvidence,
  PrismaTertiaryAttendanceHistory,
  PrismaTertiaryAttendanceNfc,
  PrismaTertiaryAttendancePolicies,
  PrismaTertiaryAttendancePublication,
  PrismaTertiaryAttendanceReads,
  PrismaTertiaryAttendanceRoster,
  PrismaTertiaryAttendanceSignals,
  PrismaTertiaryAttendanceSources,
];

function stubComponents(name: string, result: symbol) {
  const spies = COMPONENTS.flatMap((component) => {
    const prototype: object = component.prototype;
    if (!Object.getOwnPropertyNames(prototype).includes(name)) return [];
    const spy = jest.fn().mockReturnValue(result);
    const original = Object.getOwnPropertyDescriptor(prototype, name)!;
    Object.defineProperty(prototype, name, {
      value: spy,
      configurable: true,
      writable: true,
    });
    return [
      { spy, restore: () => Object.defineProperty(prototype, name, original) },
    ];
  });
  return spies;
}

describe('AC3 the complete adapter', () => {
  it('has exactly 27 port methods to implement', () => {
    expect(PORT).toHaveLength(27);
  });

  it.each([...PORT, ...CAPTURE])(
    'implements %s and delegates it with its arguments',
    (name) => {
      expect(
        Object.getOwnPropertyNames(PrismaTertiaryAttendanceStore.prototype),
      ).toContain(name);
      const result = Symbol(name);
      const stubs = stubComponents(name, result);
      try {
        const store = new PrismaTertiaryAttendanceStore(database());
        const method: unknown = Reflect.get(store, name);
        expect(typeof method).toBe('function');
        expect(Reflect.apply(method as () => unknown, store, ['a', 'b'])).toBe(
          result,
        );
        expect(stubs.flatMap((s) => s.spy.mock.calls)).toEqual([['a', 'b']]);
      } finally {
        stubs.forEach((s) => s.restore());
      }
    },
  );

  it.each(EVIDENCE)('implements evidence method %s', (name) => {
    const result = Symbol(name);
    const stubs = stubComponents(name, result);
    try {
      const store = new PrismaTertiaryAttendanceEvidenceStore(database());
      expect(store).toBeInstanceOf(TertiaryAttendanceEvidenceStore);
      const method: unknown = Reflect.get(store, name);
      expect(Reflect.apply(method as () => unknown, store, ['a'])).toBe(result);
    } finally {
      stubs.forEach((s) => s.restore());
    }
  });

  it('satisfies the capture extension the services require', () => {
    const store = new PrismaTertiaryAttendanceStore(database());
    expect(captureStoreExtension(store)).toBe(store);
  });
});
