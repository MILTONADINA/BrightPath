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
import { supabase } from "@/integrations/supabase/client";
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";
import { backendApi } from "@/lib/backend-api";
import { readExcelFile, exportToExcel } from "@/lib/excel-utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { phoneSchema } from "@/lib/validation";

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

    const [
      { data: existingPrincipals },
      { data: pendingPrincipals },
      existingProfilesResponse,
      { data: existingUsernames },
      { data: existingInvitations },
    ] = await Promise.all([
      supabase
        .from("user_roles")
        .select("user_id")
        .eq("school_id", profile.school_id)
        .eq("role", "principal")
        .limit(1),
      supabase
        .from("user_invitations_v2")
        .select("id")
        .eq("tenant_id", profile.tenant_id)
        .eq("role", "principal")
        .eq("status", "pending")
        .limit(1),
      backendApi.post('/profiles/batch', { emails }),
      supabase
        .from("user_identity")
        .select("canonical_username")
        .in("canonical_username", usernames),
      supabase
        .from("user_invitations_v2")
        .select("id, email")
        .in("email", emails)
        .eq("status", "pending"),
    ]);
    
    const existingProfiles = existingProfilesResponse.data || [];

    const principalExists =
      (existingPrincipals?.length || 0) > 0 ||
      (pendingPrincipals?.length || 0) > 0;
    const existingProfileEmails = new Set(
      existingProfiles
        ?.filter((p): p is { id: string; email: string } => p.email !== null)
        .map((p) => p.email) || []
    );
    const existingUsernameSet = new Set(
      existingUsernames
        ?.filter(
          (u): u is { canonical_username: string } =>
            u.canonical_username !== null
        )
        .map((u) => u.canonical_username) || []
    );
    const existingInvitationEmails = new Set(
      existingInvitations
        ?.filter((i): i is { id: string; email: string } => i.email !== null)
        .map((i) => i.email) || []
    );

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

          // Call Edge Function to create invitations with hashed passwords
          const data = await invokeEdgeFunction<{ results?: Array<{ success?: boolean; credentials?: { email: string; name: string; username: string; temporaryPassword: string }; error?: string; email?: string }> }>("create-bulk-invitations", {
            users: batchData.map(({ globalIndex, ...user }) => user),
            tenant_id: profile.tenant_id,
            school_id: profile.school_id,
            invited_by: profile.id,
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
      <DialogContent className="w-[calc(100%-1rem)] sm:max-w-[900px] max-h-[95vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Bulk User Import</DialogTitle>
          <DialogDescription>
            Import multiple users at once using an Excel or CSV file. Preview
            and validate before importing.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Download Template */}
          <div className="border rounded-lg p-4 bg-muted/50">
            <h4 className="font-medium mb-2">Step 1: Download Template</h4>
            <p className="text-sm text-muted-foreground mb-3">
              Download the template and fill in user details
            </p>
            <Button
              variant="outline"
              onClick={downloadTemplate}
              className="w-full"
            >
              <DownloadIcon className="mr-2 h-4 w-4" />
              Download Template
            </Button>
          </div>

          {/* Upload File */}
          <div className="border rounded-lg p-4">
            <h4 className="font-medium mb-2">Step 2: Upload Completed File</h4>
            <p className="text-sm text-muted-foreground mb-3">
              Upload your file with user data (Excel or CSV)
            </p>
            <div className="border-2 border-dashed rounded-lg p-6 text-center">
              <UploadIcon className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground mb-2">
                {file ? file.name : "Click to upload or drag and drop"}
              </p>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileUpload}
                disabled={importMutation.isPending}
                className="hidden"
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
            </div>
          </div>

          {/* Progress */}
          {importMutation.isPending && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Importing users...</span>
                <span>{progress}%</span>
              </div>
              <Progress value={progress} />
            </div>
          )}

          {/* Validation Errors */}
          {validationErrors.length > 0 && (
            <Alert variant="destructive">
              <ErrorIcon className="h-4 w-4" />
              <AlertDescription>
                <p className="font-medium mb-2">
                  Found {validationErrors.length} validation errors:
                </p>
                <ScrollArea className="h-32">
                  <ul className="text-sm space-y-1">
                    {validationErrors.map((validationError, index) => (
                      <li
                        key={`validation-error-${validationError.row}-${index}`}
                      >
                        Row {validationError.row}:{" "}
                        {String(validationError.message || "Validation error")}
                      </li>
                    ))}
                  </ul>
                </ScrollArea>
              </AlertDescription>
            </Alert>
          )}

          {/* Preview Section */}
          {showPreview && previewData && (
            <div className="border rounded-lg p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-medium">Import Preview</h4>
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
              </div>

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
                  <ErrorIcon className="h-4 w-4" />
                  <AlertDescription>
                    <p className="font-medium mb-2">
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
                    </p>
                    <ScrollArea className="h-40">
                      <ul className="text-sm space-y-1">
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
                              className="mr-2"
                            >
                              Row {issue.row}
                            </Badge>
                            <strong>{issue.field}:</strong> {issue.message}
                          </li>
                        ))}
                      </ul>
                    </ScrollArea>
                  </AlertDescription>
                </Alert>
              )}

              {previewData.principalExists && previewData.principalInImport && (
                <Alert variant="destructive">
                  <ErrorIcon className="h-4 w-4" />
                  <AlertDescription>
                    A principal already exists for this school. Users with
                    principal role will not be imported.
                  </AlertDescription>
                </Alert>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="border rounded-lg p-3 bg-green-50 dark:bg-green-950">
                  <div className="text-sm text-muted-foreground">
                    Valid Users
                  </div>
                  <div className="text-2xl font-bold">
                    {previewData.validUsers.length -
                      previewData.validationIssues.filter(
                        (i) => i.severity === "error"
                      ).length}
                  </div>
                </div>
                <div className="border rounded-lg p-3 bg-red-50 dark:bg-red-950">
                  <div className="text-sm text-muted-foreground">Errors</div>
                  <div className="text-2xl font-bold text-red-600 dark:text-red-400">
                    {
                      previewData.validationIssues.filter(
                        (i) => i.severity === "error"
                      ).length
                    }
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  onClick={handleConfirmImport}
                  disabled={previewData.validationIssues.some(
                    (i) => i.severity === "error"
                  )}
                >
                  <CheckCircleIcon className="mr-2 h-4 w-4" />
                  Confirm & Import
                </Button>
                <Button variant="outline" onClick={() => setShowPreview(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {/* Credentials Download */}
          {showCredentials &&
            result?.credentials &&
            result.credentials.length > 0 && (
              <Alert>
                <DescriptionIcon className="h-4 w-4" />
                <AlertDescription>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium mb-1">Credentials Generated</p>
                      <p className="text-sm text-muted-foreground">
                        {result.credentials.length} user credentials have been
                        generated. Download them securely.
                      </p>
                    </div>
                    <Button
                      onClick={downloadCredentials}
                      variant="outline"
                      size="sm"
                    >
                      <DownloadIcon className="mr-2 h-4 w-4" />
                      Download
                    </Button>
                  </div>
                </AlertDescription>
              </Alert>
            )}

          {/* Results */}
          {result && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="border rounded-lg p-3 bg-green-50 dark:bg-green-950">
                  <div className="flex items-center gap-2 text-green-700 dark:text-green-300">
                    <CheckCircleIcon className="h-4 w-4" />
                    <span className="font-medium">Success</span>
                  </div>
                  <p className="text-2xl font-bold text-green-900 dark:text-green-100 mt-1">
                    {result.success}
                  </p>
                </div>
                <div className="border rounded-lg p-3 bg-red-50 dark:bg-red-950">
                  <div className="flex items-center gap-2 text-red-700 dark:text-red-300">
                    <ErrorIcon className="h-4 w-4" />
                    <span className="font-medium">Failed</span>
                  </div>
                  <p className="text-2xl font-bold text-red-900 dark:text-red-100 mt-1">
                    {result.failed}
                  </p>
                </div>
              </div>

              {result.errors.length > 0 && (
                <div>
                  <Button
                    variant="outline"
                    onClick={downloadErrors}
                    className="w-full"
                  >
                    <DownloadIcon className="mr-2 h-4 w-4" />
                    Download Error Report
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex gap-2 justify-end mt-4">
          <Button variant="outline" onClick={handleClose}>
            {result ? "Close" : "Cancel"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
