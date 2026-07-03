import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { createBulkInvitations } from "@/lib/api/imports";
// CSPRNG (crypto.getRandomValues) temp-password generator — Math.random() is
// predictable and these seed INITIAL credentials for privileged accounts.
import { generateTempPassword } from "@/lib/security";
import {
  BATCH_SIZE,
  type UserRow,
  type ImportError,
  type ImportResult,
} from "./bulkImportTypes";

interface UseBulkImportMutationOptions {
  tenantId: string | undefined;
  schoolId: string | undefined;
  profileId: string;
  setProgress: (progress: number) => void;
  setResult: (result: ImportResult) => void;
  setShowCredentials: (show: boolean) => void;
}

export function useBulkImportMutation({
  tenantId,
  schoolId,
  profileId,
  setProgress,
  setResult,
  setShowCredentials,
}: UseBulkImportMutationOptions) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      users,
      startBatch = 0,
    }: {
      users: UserRow[];
      startBatch?: number;
    }) => {
      if (!tenantId || !schoolId) {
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
            tenantId: tenantId!,
            schoolId: schoolId!,
            invitedBy: profileId,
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
}
