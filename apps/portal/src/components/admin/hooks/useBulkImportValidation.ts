import { validateBulkUserImport } from "@/lib/api/imports";
import type { UserRow, ValidationIssue, PreviewData } from "./bulkImportTypes";

export async function validateUsersForImport(
  users: UserRow[],
  schoolId: string
): Promise<PreviewData> {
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
    schoolId,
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
}
