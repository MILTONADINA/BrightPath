import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import UploadIcon from "@mui/icons-material/Upload";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { validateBulkUserImport, createBulkInvitations } from "@/lib/api/imports";
import { readExcelFile, exportToExcel } from "@/lib/excel-utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { phoneSchema } from "@/lib/validation";
import { Box } from "@mui/material";

interface BulkUserImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const userSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100),
  email: z.string().trim().email("Invalid email address").max(255),
  phone: z
    .string()
    .trim()
    .optional()
    .refine(
      (value) => !value || phoneSchema.safeParse(value).success,
      "Invalid phone number format (use E.164 format, e.g., +254712345678)"
    ),
  role: z.enum([
    "admin",
    "principal",
    "teacher",
    "exam_officer",
    "hod",
    "finance",
    "parent",
  ]),
});

type UserRow = z.infer<typeof userSchema>;

interface ImportError {
  row: number;
  error: string;
  data: Partial<UserRow>;
}

interface ImportResult {
  success: number;
  failed: number;
  errors: ImportError[];
  credentials?: Array<{
    email: string;
    name: string;
    username: string;
    temporaryPassword: string;
  }>;
}

interface ValidationIssue {
  row: number;
  field: string;
  message: string;
  severity: "error" | "warning";
}

interface PreviewData {
  validUsers: UserRow[];
  validationIssues: ValidationIssue[];
  duplicateEmails: string[];
  duplicateUsernames: string[];
  principalExists: boolean;
  principalInImport: boolean;
}

export function BulkUserImportDialog({
  open,
  onOpenChange,
}: BulkUserImportDialogProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [validationErrors, setValidationErrors] = useState<ValidationIssue[]>(
    []
  );
  const [previewData, setPreviewData] = useState<PreviewData | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [showCredentials, setShowCredentials] = useState(false);
  const BATCH_SIZE = 50;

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

  const generateTempPassword = (): string => {
    const chars =
      "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
    let password = "";
    for (let i = 0; i < 16; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password;
  };

  // Validate users and check for duplicates
  const validateUsers = async (users: UserRow[]): Promise<PreviewData> => {
    if (!profile?.tenant_id || !profile?.school_id) {
      throw new Error("Tenant or school information missing");
    }

    // Batch fetch existing data for efficiency
    const emails = users.map((u) => u.email.toLowerCase().trim());
    const usernames = users.map((u) =>
      u.email
        .split("@")[0]
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, "_")
    );

    const validationResult = await validateBulkUserImport({
      emails,
      usernames,
      schoolId: profile.school_id!,
    });

    const principalExists =
      validationResult.existingPrincipalCount > 0 ||
      validationResult.pendingPrincipalCount > 0;
    const existingProfileEmails = new Set(validationResult.existingProfileEmails);
    const existingUsernameSet = new Set(validationResult.existingUsernames);
    const existingInvitationEmails = new Set(validationResult.existingInvitationEmails);

    const validationIssues: ValidationIssue[] = [];
    const validUsers: UserRow[] = [];
    const duplicateEmails: string[] = [];
    const duplicateUsernames: string[] = [];
    let principalInImport = false;

    // Validate each user
    for (let i = 0; i < users.length; i++) {
      const user = users[i];
      const rowNum = i + 2; // +2 for header and 0-index

      // Check for principal in import
      if (user.role === "principal") {
        if (principalInImport) {
          validationIssues.push({
            row: rowNum,
            field: "role",
            message:
              "Multiple principals found in import. Only one principal is allowed per school.",
            severity: "error",
          });
        } else {
          principalInImport = true;
          if (principalExists) {
            validationIssues.push({
              row: rowNum,
              field: "role",
              message:
                "A principal already exists for this school. Cannot assign another principal.",
              severity: "error",
            });
          }
        }
      }

      // Check for duplicate emails in import
      const emailLower = user.email.toLowerCase().trim();
      if (existingProfileEmails.has(emailLower)) {
        duplicateEmails.push(user.email);
        validationIssues.push({
          row: rowNum,
          field: "email",
          message: `Duplicate email in import: ${user.email} (also found in system)`,
          severity: "error",
        });
      }

      // Generate and check username
      const username = user.email
        .split("@")[0]
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, "_");
      if (existingUsernameSet.has(username)) {
        duplicateUsernames.push(username);
        validationIssues.push({
          row: rowNum,
          field: "username",
          message: `Duplicate username in import: ${username}`,
          severity: "error",
        });
      }

      // Check if email already invited
      if (existingInvitationEmails.has(emailLower)) {
        validationIssues.push({
          row: rowNum,
          field: "email",
          message: `Email already has a pending invitation: ${user.email}`,
          severity: "warning",
        });
      }

      validUsers.push(user);
    }

    return {
      validUsers,
      validationIssues,
      duplicateEmails,
      duplicateUsernames,
      principalExists,
      principalInImport,
    };
  };

  const importMutation = useMutation({
    mutationFn: async ({
      users,
      startBatch = 0,
    }: {
      users: UserRow[];
      startBatch?: number;
    }) => {
      if (!profile?.tenant_id || !profile?.school_id) {
        throw new Error("Tenant or school information missing");
      }

      const errors: ImportError[] = [];
      let successCount = 0;
      const credentials: Array<{
        email: string;
        name: string;
        username: string;
        temporaryPassword: string;
      }> = [];

      // Process in batches
      const totalBatches = Math.ceil(users.length / BATCH_SIZE);
      let processedCount = startBatch * BATCH_SIZE;

      for (
        let batchIndex = startBatch;
        batchIndex < totalBatches;
        batchIndex++
      ) {
        const batchStart = batchIndex * BATCH_SIZE;
        const batchEnd = Math.min(batchStart + BATCH_SIZE, users.length);
        const batch = users.slice(batchStart, batchEnd);

        setProgress(
          Math.round(((batchStart + batch.length) / users.length) * 100)
        );

        try {
          // Prepare batch data with generated credentials
          const batchData = batch.map((user, i) => {
            const globalIndex = batchStart + i;
            const username = user.email
              .split("@")[0]
              .toLowerCase()
              .replace(/[^a-z0-9_]/g, "_");
            const tempPassword = generateTempPassword();

            return {
              email: user.email,
              full_name: user.full_name,
              phone: user.phone,
              role: user.role,
              username,
              temp_password: tempPassword,
              globalIndex, // Track original index for error reporting
            };
          });

          // Call backend to create invitations with hashed passwords
          const data = await createBulkInvitations({
            users: batchData.map(({ _globalIndex, ...user }) => user),
            tenantId: profile.tenant_id!,
            schoolId: profile.school_id!,
            invitedBy: profile.id,
          });
          const functionError = null;

          if (functionError) {
            // If entire batch fails, add errors for all users
            batchData.forEach(({ globalIndex, email }) => {
              const userData = batch.find((u) => u.email === email);
              errors.push({
                row: globalIndex + 2,
                error: functionError.message || "Failed to create invitations",
                data: userData || {
                  full_name: "",
                  email,
                  role: "teacher" as const,
                },
              });
            });
          } else if (data?.results) {
            // Process individual results
            data.results.forEach(
              (
                result: {
                  success?: boolean;
                  credentials?: {
                    email: string;
                    name: string;
                    username: string;
                    temporaryPassword: string;
                  };
                  error?: string;
                  email?: string;
                },
                i: number
              ) => {
                const batchItem = batchData[i];
                const globalIndex = batchItem.globalIndex;

                if (result.success && result.credentials) {
                  successCount++;
                  credentials.push(result.credentials);
                } else {
                  const userData = batch.find((u) => u.email === result.email);
                  errors.push({
                    row: globalIndex + 2,
                    error: result.error || "Failed to create invitation",
                    data: userData || {
                      full_name: "",
                      email: result.email || "",
                      role: "teacher" as const,
                    },
                  });
                }
              }
            );
          }

          processedCount += batch.length;
        } catch (error: unknown) {
          // If batch processing fails, add errors for all users in batch
          batch.forEach((user, i) => {
            const globalIndex = batchStart + i;
            errors.push({
              row: globalIndex + 2,
              error:
                (error instanceof Error ? error.message : String(error)) ||
                "Unknown error",
              data: user,
            });
          });
          processedCount += batch.length;
        }

        // Small delay between batches to prevent rate limiting
        if (batchIndex < totalBatches - 1) {
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      }

      return {
        success: successCount,
        failed: errors.length,
        errors,
        credentials,
      };
    },
    onSuccess: (result) => {
      setResult(result);
      queryClient.invalidateQueries({ queryKey: ["tenant-users"] });
      queryClient.invalidateQueries({ queryKey: ["user-invitations"] });

      if (result.failed === 0) {
        toast.success(`Successfully invited ${result.success} users`);
        if (result.credentials && result.credentials.length > 0) {
          setShowCredentials(true);
        }
      } else {
        toast.warning(
          `Invited ${result.success} users, ${result.failed} failed`
        );
      }
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error ? error.message : "Failed to import users";
      toast.error(message);
    },
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (!uploadedFile) return;

    // Validate file size (max 10MB)
    const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
    if (uploadedFile.size > MAX_FILE_SIZE) {
      toast.error(
        `File size exceeds maximum limit of ${(
          MAX_FILE_SIZE /
          1024 /
          1024
        ).toFixed(0)}MB. Please upload a smaller file.`
      );
      return;
    }

    // Validate file type
    const allowedTypes = [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", // .xlsx
      "application/vnd.ms-excel", // .xls
      "text/csv", // .csv
    ];
    if (
      !allowedTypes.includes(uploadedFile.type) &&
      !uploadedFile.name.match(/\.(xlsx|xls|csv)$/i)
    ) {
      toast.error(
        "Invalid file type. Please upload an Excel (.xlsx, .xls) or CSV file."
      );
      return;
    }

    try {
      const result = await readExcelFile(uploadedFile);
      const rawDataArray = result.data; // This is an array of objects from the file

      // The data is already an array of objects with header keys
      if (rawDataArray.length === 0) {
        toast.error(
          "File is empty or missing headers. Please upload a file with user data."
        );
        return;
      }

      // readExcelFile returns an array of objects where keys are the headers
      const jsonData = rawDataArray;

      if (jsonData.length === 0) {
        toast.error(
          "File contains only headers. Please upload a file with user data."
        );
        return;
      }

      // Basic schema validation first
      const validationErrors: ValidationIssue[] = [];
      const validUsers: UserRow[] = [];

      jsonData.forEach((row, index) => {
        try {
          const validated = userSchema.parse(row);
          validUsers.push(validated);
        } catch (error: unknown) {
          if (error instanceof z.ZodError) {
            validationErrors.push({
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

      if (validationErrors.length > 0) {
        setValidationErrors(validationErrors);
        toast.error(
          `Found ${validationErrors.length} validation errors. Please fix them and try again.`
        );
        return;
      }

      setFile(uploadedFile);
      setValidationErrors([]);

      // Perform comprehensive validation (duplicates, existing users, etc.)
      try {
        const preview = await validateUsers(validUsers);
        setPreviewData(preview);
        setShowPreview(true);
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : "Unknown validation error";
        toast.error(`Validation failed: ${message}`);
      }
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to parse file. Please check the format.";
      toast.error(message);
    }
  };

  const handleConfirmImport = () => {
    if (!previewData) return;

    // Filter out users with errors (keep warnings)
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

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent sx={{ width: 'calc(100%-1rem)', maxWidth: { sm: '900px' }, maxHeight: '95vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Bulk User Import</DialogTitle>
          <DialogDescription>
            Import multiple users at once using an Excel or CSV file. Preview
            and validate before importing.
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Download Template */}
          <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2, bgcolor: 'action.hover' }}>
            <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Step 1: Download Template</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1.5 }}>
              Download the template and fill in user details
            </Box>
            <Button
              variant="outline"
              onClick={downloadTemplate}
              sx={{ width: '100%' }}
            >
              <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Download Template
            </Button>
          </Box>

          {/* Upload File */}
          <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2 }}>
            <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Step 2: Upload Completed File</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1.5 }}>
              Upload your file with user data (Excel or CSV)
            </Box>
            <Box sx={{ borderRadius: 2, p: 3, textAlign: 'center', border: '2px dashed', borderColor: 'divider' }}>
              <UploadIcon sx={{ mx: 'auto', height: 32, width: 32, color: 'text.secondary', mb: 1 }} />
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                {file ? file.name : "Click to upload or drag and drop"}
              </Box>
              <Box component="input"
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileUpload}
                disabled={importMutation.isPending}
                sx={{ display: 'none' }}
                id="file-upload"
                aria-label="Upload user data file"
              />
              <Button
                variant="outline"
                onClick={() => document.getElementById("file-upload")?.click()}
                disabled={importMutation.isPending}
              >
                Select File
              </Button>
            </Box>
          </Box>

          {/* Progress */}
          {importMutation.isPending && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <span>Importing users...</span>
                <span>{progress}%</span>
              </Box>
              <Progress value={progress} />
            </Box>
          )}

          {/* Validation Errors */}
          {validationErrors.length > 0 && (
            <Alert variant="destructive">
              <ErrorIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                <Box component="p" sx={{ fontWeight: 500, mb: 1 }}>
                  Found {validationErrors.length} validation errors:
                </Box>
                <ScrollArea sx={{ height: 128 }}>
                  <Box component="ul" sx={{ fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    {validationErrors.map((validationError, index) => (
                      <li
                        key={`validation-error-${validationError.row}-${index}`}
                      >
                        Row {validationError.row}:{" "}
                        {String(validationError.message || "Validation error")}
                      </li>
                    ))}
                  </Box>
                </ScrollArea>
              </AlertDescription>
            </Alert>
          )}

          {/* Preview Section */}
          {showPreview && previewData && (
            <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box component="h4" sx={{ fontWeight: 500 }}>Import Preview</Box>
                <Badge
                  variant={
                    previewData.validationIssues.filter(
                      (i) => i.severity === "error"
                    ).length > 0
                      ? "destructive"
                      : "default"
                  }
                >
                  {previewData.validUsers.length} users ready
                </Badge>
              </Box>

              {previewData.validationIssues.length > 0 && (
                <Alert
                  variant={
                    previewData.validationIssues.some(
                      (i) => i.severity === "error"
                    )
                      ? "destructive"
                      : "default"
                  }
                >
                  <ErrorIcon sx={{ height: 16, width: 16 }} />
                  <AlertDescription>
                    <Box component="p" sx={{ fontWeight: 500, mb: 1 }}>
                      Found{" "}
                      {
                        previewData.validationIssues.filter(
                          (i) => i.severity === "error"
                        ).length
                      }{" "}
                      errors and{" "}
                      {
                        previewData.validationIssues.filter(
                          (i) => i.severity === "warning"
                        ).length
                      }{" "}
                      warnings
                    </Box>
                    <ScrollArea sx={{ height: 160 }}>
                      <Box component="ul" sx={{ fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                        {previewData.validationIssues.map((issue, index) => (
                          <li
                            key={`preview-issue-${issue.row}-${issue.field}-${index}`}
                          >
                            <Badge
                              variant={
                                issue.severity === "error"
                                  ? "destructive"
                                  : "secondary"
                              }
                              sx={{ mr: 1 }}
                            >
                              Row {issue.row}
                            </Badge>
                            <strong>{issue.field}:</strong> {issue.message}
                          </li>
                        ))}
                      </Box>
                    </ScrollArea>
                  </AlertDescription>
                </Alert>
              )}

              {previewData.principalExists && previewData.principalInImport && (
                <Alert variant="destructive">
                  <ErrorIcon sx={{ height: 16, width: 16 }} />
                  <AlertDescription>
                    A principal already exists for this school. Users with
                    principal role will not be imported.
                  </AlertDescription>
                </Alert>
              )}

              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1.5 }}>
                <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 1.5, bgcolor: 'success.light' }}>
                  <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Valid Users
                  </Box>
                  <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                    {previewData.validUsers.length -
                      previewData.validationIssues.filter(
                        (i) => i.severity === "error"
                      ).length}
                  </Box>
                </Box>
                <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 1.5, bgcolor: 'error.light' }}>
                  <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Errors</Box>
                  <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>
                    {
                      previewData.validationIssues.filter(
                        (i) => i.severity === "error"
                      ).length
                    }
                  </Box>
                </Box>
              </Box>

              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button
                  onClick={handleConfirmImport}
                  disabled={previewData.validationIssues.some(
                    (i) => i.severity === "error"
                  )}
                >
                  <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Confirm & Import
                </Button>
                <Button variant="outline" onClick={() => setShowPreview(false)}>
                  Cancel
                </Button>
              </Box>
            </Box>
          )}

          {/* Credentials Download */}
          {showCredentials &&
            result?.credentials &&
            result.credentials.length > 0 && (
              <Alert>
                <DescriptionIcon sx={{ height: 16, width: 16 }} />
                <AlertDescription>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <Box component="p" sx={{ fontWeight: 500, mb: 0.5 }}>Credentials Generated</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {result.credentials.length} user credentials have been
                        generated. Download them securely.
                      </Box>
                    </div>
                    <Button
                      onClick={downloadCredentials}
                      variant="outline"
                      size="sm"
                    >
                      <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                      Download
                    </Button>
                  </Box>
                </AlertDescription>
              </Alert>
            )}

          {/* Results */}
          {result && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1.5 }}>
                <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 1.5, bgcolor: 'success.light' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'success.main' }}>
                    <CheckCircleIcon sx={{ height: 16, width: 16 }} />
                    <Box component="span" sx={{ fontWeight: 500 }}>Success</Box>
                  </Box>
                  <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main', mt: 0.5 }}>
                    {result.success}
                  </Box>
                </Box>
                <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 1.5, bgcolor: 'error.light' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'error.main' }}>
                    <ErrorIcon sx={{ height: 16, width: 16 }} />
                    <Box component="span" sx={{ fontWeight: 500 }}>Failed</Box>
                  </Box>
                  <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main', mt: 0.5 }}>
                    {result.failed}
                  </Box>
                </Box>
              </Box>

              {result.errors.length > 0 && (
                <div>
                  <Button
                    variant="outline"
                    onClick={downloadErrors}
                    sx={{ width: '100%' }}
                  >
                    <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Download Error Report
                  </Button>
                </div>
              )}
            </Box>
          )}
        </Box>

        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 2 }}>
          <Button variant="outline" onClick={handleClose}>
            {result ? "Close" : "Cancel"}
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
