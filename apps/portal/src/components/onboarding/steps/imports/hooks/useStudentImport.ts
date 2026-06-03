/**
 * Orchestrator hook for student import — composes sub-hooks.
 * No direct state or logic — delegates to specialized hooks.
 */
import { useStudentImportTemplates } from "./useStudentImportTemplates";
import { useStudentImportParse } from "./useStudentImportParse";
import { useStudentImportSubmit } from "./useStudentImportSubmit";

// Re-export types for component consumption
export type { ValidationError, ParsedStudent } from "./useStudentImportParse";
export type { ImportResult } from "./useStudentImportSubmit";

export function useStudentImport(correlationId: string, onComplete: () => void) {
  const templates = useStudentImportTemplates();
  const parse = useStudentImportParse(correlationId);
  const submit = useStudentImportSubmit(correlationId, onComplete);

  return {
    // Template downloads
    downloadTemplate: templates.downloadTemplate,
    downloadReferenceData: templates.downloadReferenceData,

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
