/**
 * Shared types for the ImportWizard component family.
 */

export type Step = "upload" | "map" | "preview" | "validate" | "complete";

export interface ImportWizardProps {
  title: string;
  description: string;
  requiredFields: string[];
  optionalFields?: string[];
  fieldAliases?: Record<string, string[]>;
  templateData?: Record<string, unknown>[];
  onImport: (
    data: unknown[]
  ) => Promise<{ success: number; failed: number; errors?: unknown[] }>;
  onComplete?: () => void;
  dataCleaners?: Record<string, (value: unknown) => unknown>;
}

export interface ValidationError {
  row: number;
  errors: string[];
  data: Record<string, unknown>;
}

export interface ImportResult {
  success: number;
  failed: number;
  errors?: Array<{
    row?: number;
    error?: string;
    errors?: string[];
    data?: unknown;
  }>;
}

export interface ImportWizardState {
  step: Step;
  file: File | null;
  rows: Record<string, unknown>[];
  editedRows: Record<string, unknown>[];
  headers: string[];
  mapping: Record<string, string>;
  validationErrors: ValidationError[];
  importResult: ImportResult | null;
}

export interface ImportWizardActions {
  setStep: (step: Step) => void;
  setMapping: (mapping: Record<string, string>) => void;
  handleFileUpload: (file: File) => Promise<void>;
  handleMappingNext: () => void;
  updateRowValue: (rowIndex: number, field: string, value: unknown) => void;
  handleValidate: () => void;
  handleImport: () => Promise<void>;
  downloadTemplate: () => Promise<void>;
  downloadErrors: () => Promise<void>;
  resetWizard: () => void;
}
