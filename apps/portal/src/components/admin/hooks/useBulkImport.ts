import { useState, useRef } from "react";
import { z } from "zod";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { readExcelFile, exportToExcel } from "@/lib/excel-utils";
import { userSchema, type UserRow, type ValidationIssue, type PreviewData, type ImportResult } from "./bulkImportTypes";
import { validateUsersForImport } from "./useBulkImportValidation";
import { useBulkImportMutation } from "./useBulkImportMutation";

// Re-export types so existing consumers of this module still work
export type { UserRow, ImportError, ImportResult, ValidationIssue, PreviewData } from "./bulkImportTypes";

export function useBulkImport(onOpenChange: (open: boolean) => void) {
  const { profile } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [validationErrors, setValidationErrors] = useState<ValidationIssue[]>([]);
  const [previewData, setPreviewData] = useState<PreviewData | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [showCredentials, setShowCredentials] = useState(false);

  const importMutation = useBulkImportMutation({
    tenantId: profile?.tenant_id,
    schoolId: profile?.school_id,
    profileId: profile?.id ?? "",
    setProgress,
    setResult,
    setShowCredentials,
  });

  const downloadTemplate = async () => {
    const template = [
      {
        full_name: "John Doe",
        email: "john.doe@example.com",
        phone: "+254712345678",
        role: "teacher",
      },
      {
        full_name: "Jane Smith",
        email: "jane.smith@example.com",
        phone: "+254723456789",
        role: "admin",
      },
    ];

    await exportToExcel(template, "User_Import_Template", "Users");
    toast.success("Template downloaded successfully");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (!uploadedFile) return;

    // Validate file size (max 10MB)
    const MAX_FILE_SIZE = 10 * 1024 * 1024;
    if (uploadedFile.size > MAX_FILE_SIZE) {
      toast.error(
        `File size exceeds maximum limit of ${(MAX_FILE_SIZE / 1024 / 1024).toFixed(0)}MB. Please upload a smaller file.`
      );
      return;
    }

    // Validate file type
    const allowedTypes = [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
      "text/csv",
    ];
    if (
      !allowedTypes.includes(uploadedFile.type) &&
      !uploadedFile.name.match(/\.(xlsx|xls|csv)$/i)
    ) {
      toast.error("Invalid file type. Please upload an Excel (.xlsx, .xls) or CSV file.");
      return;
    }

    try {
      const result = await readExcelFile(uploadedFile);
      const rawDataArray = result.data;

      if (rawDataArray.length === 0) {
        toast.error("File is empty or missing headers. Please upload a file with user data.");
        return;
      }

      const jsonData = rawDataArray;
      if (jsonData.length === 0) {
        toast.error("File contains only headers. Please upload a file with user data.");
        return;
      }

      // Basic schema validation first
      const schemaErrors: ValidationIssue[] = [];
      const validUsers: UserRow[] = [];

      jsonData.forEach((row, index) => {
        try {
          const validated = userSchema.parse(row);
          validUsers.push(validated);
        } catch (error: unknown) {
          if (error instanceof z.ZodError) {
            schemaErrors.push({
              row: index + 2,
              field: "validation",
              message: error.errors
                .map((e) => `${e.path.join(".")}: ${e.message}`)
                .join(", "),
              severity: "error",
            });
          }
        }
      });

      if (schemaErrors.length > 0) {
        setValidationErrors(schemaErrors);
        toast.error(`Found ${schemaErrors.length} validation errors. Please fix them and try again.`);
        return;
      }

      setFile(uploadedFile);
      setValidationErrors([]);

      // Perform comprehensive validation
      if (!profile?.tenant_id || !profile?.school_id) {
        toast.error("Tenant or school information missing");
        return;
      }

      try {
        const preview = await validateUsersForImport(validUsers, profile.school_id!);
        setPreviewData(preview);
        setShowPreview(true);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Unknown validation error";
        toast.error(`Validation failed: ${message}`);
      }
    } catch (error: unknown) {
      const message = error instanceof Error
        ? error.message
        : "Failed to parse file. Please check the format.";
      toast.error(message);
    }
  };

  const handleConfirmImport = () => {
    if (!previewData) return;

    const usersToImport = previewData.validUsers.filter((_user, index) => {
      const rowNum = index + 2;
      const hasError = previewData.validationIssues.some(
        (issue) => issue.row === rowNum && issue.severity === "error"
      );
      return !hasError;
    });

    if (usersToImport.length === 0) {
      toast.error("No valid users to import. Please fix errors and try again.");
      return;
    }

    setShowPreview(false);
    importMutation.mutate({ users: usersToImport });
  };

  const downloadErrors = async () => {
    if (!result || result.errors.length === 0) return;

    const errorData = result.errors.map((e) => ({
      Row: e.row,
      Error: e.error,
      ...e.data,
    }));

    await exportToExcel(errorData, "User_Import_Errors", "Errors");
    toast.success("Error report downloaded");
  };

  const downloadCredentials = async () => {
    if (!result?.credentials || result.credentials.length === 0) return;

    const credentialData = result.credentials.map((c) => ({
      Name: c.name,
      Email: c.email,
      Username: c.username,
      "Temporary Password": c.temporaryPassword,
      "Login URL": `${window.location.origin}/accept-invitation`,
    }));

    await exportToExcel(
      credentialData,
      `User_Credentials_${new Date().toISOString().split("T")[0]}`,
      "Credentials"
    );

    toast.success("Credentials downloaded securely");
    setShowCredentials(false);
  };

  const handleClose = () => {
    setFile(null);
    setProgress(0);
    setResult(null);
    setValidationErrors([]);
    setPreviewData(null);
    setShowPreview(false);
    setShowCredentials(false);
    onOpenChange(false);
  };

  const cancelPreview = () => {
    setShowPreview(false);
  };

  return {
    fileInputRef,
    file,
    progress,
    result,
    validationErrors,
    previewData,
    showPreview,
    showCredentials,
    importMutation,
    downloadTemplate,
    handleFileUpload,
    handleConfirmImport,
    downloadErrors,
    downloadCredentials,
    handleClose,
    cancelPreview,
  };
}
