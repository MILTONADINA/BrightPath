import { useState } from "react";
import { z } from "zod";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Upload, Download, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client.ts";
import { read, utils, writeFile } from "xlsx";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface BulkUserImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const userSchema = z.object({
  full_name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Invalid email address").max(255),
  phone: z.string().trim().optional(),
  role: z.enum(["admin", "principal", "teacher", "exam_officer", "hod", "finance", "parent"]),
});

type UserRow = z.infer<typeof userSchema>;

interface ImportResult {
  success: number;
  failed: number;
  errors: Array<{ row: number; error: string; data: any }>;
}

export function BulkUserImportDialog({ open, onOpenChange }: BulkUserImportDialogProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [validationErrors, setValidationErrors] = useState<any[]>([]);

  const downloadTemplate = () => {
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

    const ws = utils.json_to_sheet(template);
    const wb = utils.book_new();
    utils.book_append_sheet(wb, ws, "Users");
    writeFile(wb, "User_Import_Template.xlsx");
    
    toast.success("Template downloaded successfully");
  };

  const importMutation = useMutation({
    mutationFn: async (users: UserRow[]) => {
      if (!profile?.tenant_id || !profile?.school_id) {
        throw new Error("Tenant or school information missing");
      }

      const errors: Array<{ row: number; error: string; data: any }> = [];
      let successCount = 0;

      for (let i = 0; i < users.length; i++) {
        const user = users[i];
        setProgress(Math.round(((i + 1) / users.length) * 100));

        try {
          // Generate username from email
          const username = user.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '_');
          
          // Generate temporary password
          const tempPassword = Math.random().toString(36).slice(-12) + 
                              Math.random().toString(36).slice(-12).toUpperCase() + 
                              Math.random().toString(10).slice(-4);
          
          // Generate invitation token
          const invitationToken = crypto.randomUUID();

          // Create invitation
          const { error } = await supabase
            .from("user_invitations_v2")
            .insert({
              tenant_id: profile.tenant_id,
              school_id: profile.school_id,
              username: username,
              display_name: user.full_name,
              email: user.email,
              phone: user.phone || null,
              role: user.role as any,
              invited_by: profile.id,
              temp_password_hash: tempPassword,
              invitation_token: invitationToken,
              expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
            });

          if (error) {
            // Check if it's a duplicate email error
            if (error.code === '23505') {
              errors.push({
                row: i + 2, // +2 for header and 0-index
                error: `Email already invited: ${user.email}`,
                data: user,
              });
            } else {
              errors.push({
                row: i + 2,
                error: error.message,
                data: user,
              });
            }
          } else {
            successCount++;
          }
        } catch (error: any) {
          errors.push({
            row: i + 2,
            error: error.message || "Unknown error",
            data: user,
          });
        }

        // Small delay to prevent rate limiting
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      return {
        success: successCount,
        failed: errors.length,
        errors,
      };
    },
    onSuccess: (result) => {
      setResult(result);
      queryClient.invalidateQueries({ queryKey: ["tenant-users"] });
      queryClient.invalidateQueries({ queryKey: ["user-invitations"] });
      
      if (result.failed === 0) {
        toast.success(`Successfully invited ${result.success} users`);
      } else {
        toast.warning(`Invited ${result.success} users, ${result.failed} failed`);
      }
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to import users");
    },
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (!uploadedFile) return;

    try {
      const arrayBuffer = await uploadedFile.arrayBuffer();
      const workbook = read(arrayBuffer, { type: "array" });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = utils.sheet_to_json(worksheet) as any[];

      if (jsonData.length === 0) {
        toast.error("File is empty. Please upload a file with user data.");
        return;
      }

      // Validate each row
      const validationErrors: any[] = [];
      const validUsers: UserRow[] = [];

      jsonData.forEach((row, index) => {
        try {
          const validated = userSchema.parse(row);
          validUsers.push(validated);
        } catch (error: any) {
          if (error instanceof z.ZodError) {
            validationErrors.push({
              row: index + 2, // +2 for header and 0-index
              errors: error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(", "),
              data: row,
            });
          }
        }
      });

      if (validationErrors.length > 0) {
        setValidationErrors(validationErrors);
        toast.error(`Found ${validationErrors.length} validation errors. Please fix them and try again.`);
        return;
      }

      setFile(uploadedFile);
      setValidationErrors([]);
      
      // Start import
      importMutation.mutate(validUsers);
    } catch (error: any) {
      toast.error("Failed to parse file. Please check the format.");
    }
  };

  const downloadErrors = () => {
    if (!result || result.errors.length === 0) return;

    const errorData = result.errors.map((e) => ({
      Row: e.row,
      Error: e.error,
      ...e.data,
    }));

    const ws = utils.json_to_sheet(errorData);
    const wb = utils.book_new();
    utils.book_append_sheet(wb, ws, "Errors");
    writeFile(wb, "User_Import_Errors.xlsx");
    
    toast.success("Error report downloaded");
  };

  const handleClose = () => {
    setFile(null);
    setProgress(0);
    setResult(null);
    setValidationErrors([]);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>Bulk User Import</DialogTitle>
          <DialogDescription>
            Import multiple users at once using an Excel or CSV file
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Download Template */}
          <div className="border rounded-lg p-4 bg-muted/50">
            <h4 className="font-medium mb-2">Step 1: Download Template</h4>
            <p className="text-sm text-muted-foreground mb-3">
              Download the template and fill in user details
            </p>
            <Button variant="outline" onClick={downloadTemplate} className="w-full">
              <Download className="mr-2 h-4 w-4" />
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
              <Upload className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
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
              />
              <Button
                variant="outline"
                onClick={() => document.getElementById('file-upload')?.click()}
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
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <p className="font-medium mb-2">Found {validationErrors.length} validation errors:</p>
                <ScrollArea className="h-32">
                  <ul className="text-sm space-y-1">
                    {validationErrors.map((err, idx) => (
                      <li key={idx}>
                        Row {err.row}: {err.errors}
                      </li>
                    ))}
                  </ul>
                </ScrollArea>
              </AlertDescription>
            </Alert>
          )}

          {/* Results */}
          {result && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="border rounded-lg p-3 bg-green-50 dark:bg-green-950">
                  <div className="flex items-center gap-2 text-green-700 dark:text-green-300">
                    <CheckCircle className="h-4 w-4" />
                    <span className="font-medium">Success</span>
                  </div>
                  <p className="text-2xl font-bold text-green-900 dark:text-green-100 mt-1">
                    {result.success}
                  </p>
                </div>
                <div className="border rounded-lg p-3 bg-red-50 dark:bg-red-950">
                  <div className="flex items-center gap-2 text-red-700 dark:text-red-300">
                    <AlertCircle className="h-4 w-4" />
                    <span className="font-medium">Failed</span>
                  </div>
                  <p className="text-2xl font-bold text-red-900 dark:text-red-100 mt-1">
                    {result.failed}
                  </p>
                </div>
              </div>

              {result.errors.length > 0 && (
                <div>
                  <Button variant="outline" onClick={downloadErrors} className="w-full">
                    <Download className="mr-2 h-4 w-4" />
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
