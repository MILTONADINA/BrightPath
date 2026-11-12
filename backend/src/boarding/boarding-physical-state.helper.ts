/**
 * FR-013 (INV-TRUTH-015): a learner's physical state is only what was observed.
 * An unknown or unrecorded state is NOT_RECORDED, never PRESENT, ABSENT or
 * at-home. A placement, a granted leave or an expected return time proves none
 * of them.
 */
export const PHYSICAL_STATE = {
  PRESENT: 'PRESENT',
  ABSENT: 'ABSENT',
  NOT_RECORDED: 'NOT_RECORDED',
} as const;

export type PhysicalState =
  (typeof PHYSICAL_STATE)[keyof typeof PHYSICAL_STATE];

export interface ObservedPhysicalState {
  state: typeof PHYSICAL_STATE.PRESENT | typeof PHYSICAL_STATE.ABSENT;
}

/** The state projected for a learner from its latest recorded observation. */
export function physicalStateOf(
  observation: ObservedPhysicalState | null | undefined,
): PhysicalState {
  return observation ? observation.state : PHYSICAL_STATE.NOT_RECORDED;
}
