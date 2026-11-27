/**
 * 3-Step Bulk Import Wizard: Upload -> Map & Preview -> Validate & Commit
 * Implements row-level validation, idempotency, dedup, and error CSV download
 */

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { FeatureGate } from "@/components/ui/FeatureGate";
import {
  Alert,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
} from "@mui/material";
import { useImportWizard } from "./bulk-import/useImportWizard";
import { FileUploadStep } from "./bulk-import/FileUploadStep";
import { FieldMappingStep } from "./bulk-import/FieldMappingStep";
import { ImportValidationStep } from "./bulk-import/ImportValidationStep";

interface BulkImportWizardProps {
  onComplete?: () => void;
}

export function BulkImportWizard({ onComplete }: BulkImportWizardProps) {
  const {
    step,
    setStep,
    entityType,
    setEntityType,
    file,
    headers,
    rows,
    mapping,
    setMapping,
    validationResult,
    organizationId,
    setOrganizationId,
    organizationOptions,
    organizationOptionsError,
    isProcessing,
    downloadTemplate,
    handleFileUpload,
    handleValidate,
    handleCommit,
    downloadErrorsCSV,
    importJob,
    cancelImportJob,
    retryImportJob,
  } = useImportWizard(onComplete);

  const stepProgress = { upload: 25, "map-preview": 50, validate: 75 };

  return (
    <FeatureGate featureKey="bulk_operations">
      <Card sx={{ width: '100%' }}>
        <CardHeader>
          <CardTitle>Bulk Import</CardTitle>
          <CardDescription>
            Upload → Map &amp; Preview → Validate &amp; Commit
          </CardDescription>
          <Progress
            value={stepProgress[step] + (isProcessing ? 25 : 0)}
            sx={{ mt: 2 }}
          />
        </CardHeader>

        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {organizationOptionsError && (
            <Alert severity="error">{organizationOptionsError}</Alert>
          )}
          {organizationOptions.length > 1 && (
            <FormControl fullWidth required>
              <InputLabel id="bulk-import-organization-label">
                Organization
              </InputLabel>
              <Select
                labelId="bulk-import-organization-label"
                value={organizationId}
                label="Organization"
                disabled={isProcessing}
                onChange={(event) => setOrganizationId(event.target.value)}
              >
                {organizationOptions.map((organization) => (
                  <MenuItem key={organization.id} value={organization.id}>
                    {organization.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}
          {step === "upload" && (
            <FileUploadStep
              entityType={entityType}
              onEntityTypeChange={setEntityType}
              onFileUpload={(e) => { void handleFileUpload(e); }}
              onDownloadTemplate={downloadTemplate}
              isProcessing={isProcessing}
            />
          )}

          {step === "map-preview" && (
            <FieldMappingStep
              entityType={entityType}
              headers={headers}
              rows={rows}
              mapping={mapping}
              onMappingChange={setMapping}
              fileName={file?.name}
              isProcessing={isProcessing}
              onBack={() => setStep("upload")}
              onValidate={() => { void handleValidate(); }}
            />
          )}

          {step === "validate" && validationResult && (
            <ImportValidationStep
              validationResult={validationResult}
              isProcessing={isProcessing}
              onBack={() => setStep("map-preview")}
              onCommit={() => { void handleCommit(); }}
              onDownloadErrors={downloadErrorsCSV}
              importJob={importJob}
              onCancel={() => { void cancelImportJob(); }}
              onRetry={() => { void retryImportJob(); }}
            />
          )}
        </CardContent>
      </Card>
    </FeatureGate>
  );
}
