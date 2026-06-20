/**
 * TVET Hooks (barrel)
 */

export {
  useCompetencyUnits,
  useCompetencyUnit,
  useCreateCompetencyUnit,
  useUpdateCompetencyUnit,
  useDeleteCompetencyUnit,
  useCompetencyAssessments,
  useCreateCompetencyAssessment,
  useUpdateCompetencyAssessment,
} from './competency';

export {
  useIndustryAttachments,
  useIndustryAttachment,
  useCreateIndustryAttachment,
  useApproveAttachment,
  useStartAttachment,
  useCompleteAttachment,
  useLogbookEntries,
  useAddLogbookEntry,
  useApproveLogbookEntry,
  useStudentCompetencyProgress,
  useTvetStats,
} from './attachments';

export {
  useTVETPrincipalStats,
  useTVETTrades,
  useTVETPartners,
  useTVETLiaisonStats,
  useTVETPlacements,
  useTVETHODStats,
  useTVETCompetencyUnits,
  useTVETWorkshopStats,
  useTVETEquipment,
  useTVETInstructorUnits,
  useTVETPendingAssessments,
  useTVETInstructorWorkload,
  useTVETCompetencyPassRates,
  useTVETAssignInstructor,
  useAttachmentStats,
  useInstructorPendingLogbooks,
  useInstructorTraineeCount,
  useUpdateEquipmentStatus,
  useLogEquipmentMaintenance,
} from './dashboards';

export { useCreateTVETPartner } from './partners';

export type {
  TVETPrincipalStats,
  TVETLiaisonStats,
  TVETHODStats,
  TVETWorkshopStats,
  Trade,
  Partner,
  Placement,
  Equipment,
} from './dashboards';
