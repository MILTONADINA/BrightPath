interface PolicyRow {
  id: string;
  version_no: number;
  family: string;
  purposes: string[];
  projections: string[];
  allowed_rules: string[];
  effective_from: Date;
  effective_until: Date;
}
interface DecisionRow {
  id: string;
  version_no: number;
  state: string;
  record_ref: string | null;
  effective_from: Date;
  effective_until: Date;
}

export const policyView = (row: PolicyRow) => ({
  id: row.id,
  version: row.version_no,
  family: row.family,
  values: {
    purposes: row.purposes,
    projections: row.projections,
    accommodationRules: row.allowed_rules,
  },
  effectiveFrom: row.effective_from,
  effectiveUntil: row.effective_until,
});
export const guardianView = (row: DecisionRow) => ({
  id: row.id,
  version: row.version_no,
  state: row.state,
  effectiveFrom: row.effective_from,
  effectiveUntil: row.effective_until,
});
export const accommodationView = (row: DecisionRow) => ({
  id: row.id,
  version: row.version_no,
  accommodationRef: row.record_ref,
});
