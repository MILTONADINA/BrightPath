/**
 * Orchestrator hook for staff import — composes sub-hooks.
 * No direct state or logic — delegates to specialized hooks.
 */
import { useStaffImportTemplates } from "./useStaffImportTemplates";
import { useStaffImportParse } from "./useStaffImportParse";
import { useStaffImportSubmit } from "./useStaffImportSubmit";

// Re-export types for component consumption
export type { ValidationError, ParsedStaff } from "./useStaffImportParse";
export type { ImportResult } from "./useStaffImportSubmit";

export function useStaffImportLogic({ onComplete, correlationId }: { onComplete: () => void; correlationId: string }) {
  const templates = useStaffImportTemplates();
  const parse = useStaffImportParse(correlationId);
  const submit = useStaffImportSubmit(correlationId, onComplete);

  return {
    // Template downloads
    downloadTemplate: templates.downloadTemplate,
    downloadDepartments: templates.downloadDepartments,
    downloadRolesList: templates.downloadRolesList,
    downloadAvailableClasses: templates.downloadAvailableClasses,

    // File parsing + validation
    isValidating: parse.isValidating,
    parsedData: parse.parsedData,
    validationErrors: parse.validationErrors,
    fileInputRef: parse.fileInputRef,
    handleFileUpload: parse.handleFileUpload,

    // Import submission
    isImporting: submit.isImporting,
    progress: submit.progress,
    importResult: submit.importResult,
    handleImport: () => submit.handleImport(parse.parsedData, parse.validationErrors),
  };
}
