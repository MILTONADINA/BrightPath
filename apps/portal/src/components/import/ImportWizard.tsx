/**
 * 4-step import wizard: Upload -> Map -> Preview/Edit -> Validate -> Import
 * Supports CSV, TSV, XLSX with auto-detection, data cleaning, and row-level validation.
 *
 * Orchestrator component — delegates each step to a dedicated sub-component.
 */

import Box from "@mui/material/Box";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { ImportWizardProps } from "./ImportWizard.types";
import { useImportWizard } from "./useImportWizard";
import { UploadStep } from "./UploadStep";
import { MappingStep } from "./MappingStep";
import { PreviewStep } from "./PreviewStep";
import { ValidationStep, CompleteStep } from "./ValidationStep";

const stepProgress = {
  upload: 20,
  map: 40,
  preview: 60,
  validate: 80,
  complete: 100,
};

export function ImportWizard({
  title,
  description,
  requiredFields,
  optionalFields = [],
  fieldAliases = {},
  templateData = [],
  onImport,
  onComplete,
  dataCleaners = {},
}: ImportWizardProps) {
  const wizard = useImportWizard({
    title,
    requiredFields,
    optionalFields,
    fieldAliases,
    templateData,
    onImport,
    onComplete,
    dataCleaners,
  });

  return (
    <Card sx={{ width: "100%", maxWidth: "6xl", mx: "auto" }}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <Box
          component="p"
          sx={{ fontSize: "0.875rem", color: "text.secondary" }}
        >
          {description}
        </Box>
        <Progress value={stepProgress[wizard.step]} sx={{ mt: 2 }} />
      </CardHeader>

      <CardContent sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {wizard.step === "upload" && (
          <UploadStep
            onFileUpload={wizard.handleFileUpload}
            onDownloadTemplate={wizard.downloadTemplate}
          />
        )}

        {wizard.step === "map" && (
          <MappingStep
            file={wizard.file}
            rowCount={wizard.rows.length}
            headers={wizard.headers}
            requiredFields={requiredFields}
            optionalFields={optionalFields}
            mapping={wizard.mapping}
            onMappingChange={wizard.setMapping}
            onNext={wizard.handleMappingNext}
            onBack={() => wizard.setStep("upload")}
          />
        )}

        {wizard.step === "preview" && (
          <PreviewStep
            editedRows={wizard.editedRows}
            requiredFields={requiredFields}
            mapping={wizard.mapping}
            onUpdateRow={wizard.updateRowValue}
            onValidate={wizard.handleValidate}
            onBack={() => wizard.setStep("map")}
          />
        )}

        {wizard.step === "validate" && (
          <ValidationStep
            totalRows={wizard.rows.length}
            validationErrors={wizard.validationErrors}
            onDownloadErrors={wizard.downloadErrors}
            onImport={wizard.handleImport}
            onBack={() => wizard.setStep("preview")}
          />
        )}

        {wizard.step === "complete" && wizard.importResult && (
          <CompleteStep
            importResult={wizard.importResult}
            onReset={wizard.resetWizard}
          />
        )}
      </CardContent>
    </Card>
  );
}
