/**
 * FR-009 (BP-BLUEPRINT-0742-001): minimum safety triage runs at intake. An
 * immediate-danger report is escalated for manual or emergency response. It
 * never sets a finding, a sanction or a guilt state, and never erases the
 * allegation or any exculpatory material.
 */
export interface IntakeTriage {
  triageStatus: 'screened' | 'emergency_escalation';
  manualResponseRequired: boolean;
}

export function triageIntake(input: {
  immediateDanger: boolean;
}): IntakeTriage {
  if (input.immediateDanger) {
    return {
      triageStatus: 'emergency_escalation',
      manualResponseRequired: true,
    };
  }
  return { triageStatus: 'screened', manualResponseRequired: false };
}
