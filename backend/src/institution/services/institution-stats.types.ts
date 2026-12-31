/** University-application statuses that count as "awaiting a decision". */
export const PENDING_APPLICATION_STATUSES = [
  'pending',
  'preparing',
  'drafting',
  'submitted',
  'under_review',
  'waitlisted',
];

export interface JuniorSecondaryStats {
  activePathways: number;
  clubCount: number;
}
export interface PrePrimaryStats {
  totalMilestoneRecords: number;
  todayReports: number;
}
export interface PrimaryStats {
  activeHomework: number;
  activePrefects: number;
}
export interface SecondaryStats {
  pendingApplications: number;
  activeCombinations: number;
}
