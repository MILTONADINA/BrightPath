/** Feature 40 shared UX components (MUI v7, backendApi only). */
export { StatusChip, type StatusChipProps, type UxStatusTone } from './StatusChip';
export { PendingMutationStatus, type PendingMutationStatusProps } from './PendingMutationStatus';
export { OutcomeUnknownStatus, type OutcomeUnknownStatusProps } from './OutcomeUnknownStatus';
export { EffectConfirmationDialog, type EffectConfirmationDialogProps } from './EffectConfirmationDialog';
export { useEffectConfirmation, type UxConfirmationPhase, type UxEffectCommitter } from './useEffectConfirmation';
export { ChartWithTable, type ChartWithTableProps, type ChartColumn } from './ChartWithTable';
export { PrincipalCacheBoundary, type PrincipalCacheBoundaryProps } from './PrincipalCacheBoundary';
export { ResponsiveDataTable, type ResponsiveDataTableProps, type UxTableColumn, type UxRowAction } from './ResponsiveDataTable';
export { UxReleaseGateStatus, UxOutcomeClaimStatus, UxAttendanceResearchStatus } from './UxEvidenceGateStatus';
export { createBackendEffectCommitter, createBackendStatusChecker, fetchEffectPreview } from './ux-backend-adapters';
export { DestructiveConfirmationDialog, type DestructiveConfirmationDialogProps } from './DestructiveConfirmationDialog';
export { ProviderOutcomePanel, type ProviderOutcomePanelProps } from './ProviderOutcomePanel';
export { PersonNameFields, AddressLinesField, type PersonNameFieldsProps } from './PersonNameFields';
export { FormErrorSummary } from './FormErrorSummary';
export { describeFormError, preAuthFailureMessage, preAuthFieldErrors, UX_FORM_COPY, type UxFormErrorView } from './ux-form-errors';
export { unknownOutcomeFromError, isUnknownProviderStatus, mapPaymentStatusToReconcile, checkFinancePaymentStatus } from './ux-provider-outcome';
export { useProviderOutcomeGuard, type ProviderOutcomeGuard } from './useProviderOutcomeGuard';
export { hasOneNamePart, namePartsForWire, normaliseAddressLines, UX_DEFAULT_NAME_LABELS } from './ux-person-name';
