import { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import AddIcon from "@mui/icons-material/Add";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import DeleteIcon from "@mui/icons-material/Delete";
import InfoIcon from "@mui/icons-material/Info";
import SendIcon from "@mui/icons-material/Send";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { Analytics } from "@/lib/analytics";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { BulkUserImportDialog } from "@/components/admin/BulkUserImportDialog";
import type { OnboardingStepProps } from "@/types/onboarding";
import { USER_ROLES } from "@/lib/constants/roles";
import { InviteUserWizard, type InviteFormData } from "./InviteUserWizard";
import {
  getCurrentUserForOnboarding,
  getUserOnboardingContext,
  getDepartments,
  getClassSections,
  getImportedStaffWithoutAuth,
  createInvitationProfile,
} from "@/lib/api/onboarding-reference";
import { prodConsole } from "@/lib/production-logger";


const inviteSchema = z.object({
  email: z.string().email("Invalid email address"),
  role: z.string().min(1, "Role is required"),
  channel: z.enum(["email", "sms", "whatsapp"]),
});

type InviteForm = z.infer<typeof inviteSchema>;

// Extended invite interface matching bulk import structure
interface Invite extends Partial<InviteFormData> {
  id: string;
  status: "pending" | "sent" | "failed";
  // For backward compatibility with simple invites
  email: string;
  role: string;
  channel: "email" | "sms" | "whatsapp";
}

// New: Bulk invitation types
interface ImportedUser {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: string;
  created_at: string;
}

export function RolesInvitesStep({
  onNext,
  onSkip,
  correlationId,
}: OnboardingStepProps) {
  const [invites, setInvites] = useState<Invite[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [sentCount, setSentCount] = useState(0);
  const [sendError, setSendError] = useState<string | null>(null);
  const { toast} = useToast();

  // New: Bulk invitation state
  const [importedStaff, setImportedStaff] = useState<ImportedUser[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<Set<string>>(new Set());
  const [bulkChannel, setBulkChannel] = useState<'email' | 'sms' | 'whatsapp'>('email');
  const [isSendingBulk, setIsSendingBulk] = useState(false);
  const [bulkProgress, setBulkProgress] = useState(0);
  const [isLoadingStaff, setIsLoadingStaff] = useState(true);

  // Wizard state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([]);
  const [classes, setClasses] = useState<Array<{ id: string; name: string }>>([]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<InviteForm>({
    resolver: zodResolver(inviteSchema),
    defaultValues: {
      role: "teacher",
      channel: "email",
    },
  });

  const selectedRole = watch("role") as string | undefined;
  const selectedChannel = watch("channel") as string | undefined;

  // Type-safe handlers for Select components
  // Type-safe handlers for Select components
  const handleRoleChange = (value: string): void => {
    setValue("role", value, { shouldValidate: true });
  };

  const handleChannelChange = (value: string): void => {
    if (value === "email" || value === "sms" || value === "whatsapp") {
      setValue("channel", value as "sms" | "email" | "whatsapp", {
        shouldValidate: true,
      });
    }
  };

  // Load departments and classes for wizard
  useEffect(() => {
    const loadReferenceData = async () => {
      try {
        const user = await getCurrentUserForOnboarding();
        if (!user) return;

        const context = await getUserOnboardingContext(user.id);
        if (!context?.tenant_id) return;

        // Load departments
        const depts = await getDepartments(context.tenant_id);
        setDepartments(depts);

        // Load classes
        const cls = await getClassSections(context.tenant_id);
        setClasses(cls);
      } catch (error) {
        prodConsole.error('Failed to load reference data:', error);
      }
    };

    loadReferenceData();
  }, []);

  // Handle wizard save - add complete invite data to list
  const addInviteFromWizard = (data: InviteFormData) => {
    const newInvite: Invite = {
      ...data,
      id: crypto.randomUUID(),
      status: "pending",
      // Ensure required fields exist
      email: data.email,
      role: data.role || "teacher",
      channel: data.channel || "email",
    };
    setInvites([...invites, newInvite]);
    toast({
      title: "Invite Added",
      description: `Added ${data.full_name || data.email} to invite list`,
    });
  };

  // Backward compatibility: Handle simple form (if kept)
  const addInvite = (data: InviteForm) => {
    const newInvite: Invite = {
      ...data,
      id: crypto.randomUUID(),
      status: "pending",
    };
    setInvites([...invites, newInvite]);
    reset();
    toast({
      title: "Invite Added",
      description: `Added ${data.email} to invite list`,
    });
  };

  const removeInvite = (id: string) => {
    setInvites(invites.filter((inv) => inv.id !== id));
  };

  const sendInvites = async () => {
    setSendError(null);
    if (invites.length === 0) {
      const errorMsg = "Add at least one invite before sending";
      setSendError(errorMsg);
      toast({
        title: "No Invites",
        description: errorMsg,
        variant: "destructive",
      });
      return;
    }

    setIsSending(true);
    let successCount = 0;

    try {
      const user = await getCurrentUserForOnboarding();
      if (!user) {
        toast({
          title: "Authentication Required",
          description: "Please log in to send invitations.",
          variant: "destructive",
        });
        return;
      }

      for (const invite of invites) {
        try {
          // Get current tenant context
          const context = await getUserOnboardingContext(user.id);
          if (!context?.tenant_id) {
            throw new Error('No tenant context');
          }

          // STEP 1: Create complete profile record (like bulk import!)
          const profileId = crypto.randomUUID();
          await createInvitationProfile({
            id: profileId,
            tenant_id: context.tenant_id,
            school_id: context.school_id,
            full_name: invite.full_name || invite.email.split('@')[0],
            email: invite.email,
            phone: invite.phone,
            date_of_birth: invite.date_of_birth,
            gender: invite.gender,
          });

          // STEP 2: Create staff record if applicable (teachers, admin, etc.)
          const staffRoles = ['teacher', 'admin', 'principal', 'hod', 'exam_officer', 'finance', 'school_admin'];
          if (staffRoles.includes(invite.role)) {
            // Use backend API for staff creation
            try {
              await backendApi.post('/staff', {
                profileId,
                employee_number: invite.employee_number,
                hire_date: invite.hire_date,
                department: invite.department,
                specialization: invite.specialization,
                qualification: invite.qualification,
              });
            } catch (error) {
              prodConsole.error('Failed to create staff record:', error);
            }
          }

          // STEP 3: Create user_roles
          // Use backend API for role assignment
          try {
            await backendApi.post('/auth/roles', {
              userId: profileId,
              role: invite.role,
            });
          } catch (error) {
            prodConsole.error('Failed to assign user role:', error);
          }

          // STEP 4: NOW send invitation (profile already exists!)
          const tempPassword =
            Math.random().toString(36).slice(-8) +
            Math.random().toString(36).slice(-8).toUpperCase() +
            "!@#";

          const result = await backendApi.post('/onboarding/invitations', {
            email: invite.email,
            role: invite.role,
            display_name: invite.full_name || invite.email.split("@")[0],
            temp_password: tempPassword,
            phone: invite.phone,
            channel: invite.channel,
            expires_in_hours: 168, // 7 days
          });

          if (!result?.success) {
            throw new Error(result?.error || "Failed to create invitation");
          }

          setInvites((prev) =>
            prev.map((inv) =>
              inv.id === invite.id ? { ...inv, status: "sent" } : inv
            )
          );

          successCount++;
        } catch (error) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error("Failed to send invite:", error);
          setInvites((prev) =>
            prev.map((inv) =>
              inv.id === invite.id ? { ...inv, status: "failed" } : inv
            )
          );
        }
      }

      setSentCount(successCount);

      const channels = [...new Set(invites.map((inv) => inv.channel))];
      await Analytics.trackInvitesSent(successCount, channels, correlationId);

      toast({
        title: "Invites Sent",
        description: `Successfully sent ${successCount} of ${invites.length} invites`,
      });
    } catch (error: unknown) {
      const errorMessage = (error instanceof Error ? error.message : String(error)) || "Failed to send invites";
      setSendError(errorMessage);
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsSending(false);
    }
  };

  const [bulkImportOpen, setBulkImportOpen] = useState(false);

  const bulkImport = () => {
    setBulkImportOpen(true);
  };

  // New: Load imported staff on mount
  useEffect(() => {
    loadImportedStaff();
  }, []);

  const loadImportedStaff = async () => {
    try {
      const user = await getCurrentUserForOnboarding();
      if (!user) return;

      const context = await getUserOnboardingContext(user.id);
      if (!context?.tenant_id) return;

      const staff = await getImportedStaffWithoutAuth(context.tenant_id);
      setImportedStaff(staff || []);
    } catch (error) {
      prodConsole.error("Error in loadImportedStaff:", error);
    } finally {
      setIsLoadingStaff(false);
    }
  };

  // Toggle functions for bulk selection
  const toggleUser = (userId: string) => {
    const newSelected = new Set(selectedUsers);
    if (newSelected.has(userId)) {
      newSelected.delete(userId);
    } else {
      newSelected.add(userId);
    }
    setSelectedUsers(newSelected);
  };

  const toggleSelectAll = () => {
    if (selectedUsers.size === importedStaff.length) {
      setSelectedUsers(new Set());
    } else {
      setSelectedUsers(new Set(importedStaff.map((u) => u.id)));
    }
  };

  // Bulk send invitations
  const sendBulkInvites = async () => {
    if (selectedUsers.size === 0) {
      toast({
        title: "No Selection",
        description: "Please select at least one user to invite",
        variant: "destructive",
      });
      return;
    }

    setIsSendingBulk(true);
    setBulkProgress(0);

    const usersToInvite = importedStaff.filter((u) => selectedUsers.has(u.id));
    const total = usersToInvite.length;
    let success = 0;
    let failed = 0;

    for (let i = 0; i < usersToInvite.length; i++) {
      const user = usersToInvite[i];

      try {
        const invitationToken = crypto.randomUUID();
        const tempPassword =
          Math.random().toString(36).slice(-8) +
          Math.random().toString(36).slice(-8).toUpperCase() +
          "!@#";

        const { data: result } = await backendApi.post('/onboarding/invitations', {
          email: user.email,
          role: user.role,
          username: user.email.split("@")[0],
          display_name: user.full_name,
          temp_password: tempPassword,
          // invitation_token generated by backend now
          expires_in_hours: 168,
          channel: bulkChannel,
        });

        if (result?.success) {
          success++;
        } else {
          failed++;
        }
      } catch (error) {
        failed++;
        prodConsole.error(`Failed to invite ${user.email}:`, error);
      }

      setBulkProgress(((i + 1) / total) * 100);

      // Small delay to avoid rate limiting
      if (i < total - 1) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }

    setIsSendingBulk(false);
    setBulkProgress(0);

    // Refresh imported staff list
    await loadImportedStaff();

    // Clear selection
    setSelectedUsers(new Set());

    await Analytics.trackInvitesSent(success, [bulkChannel], correlationId);

    toast({
      title: "Bulk Invitations Complete",
      description: `${success} invitations sent successfully${
        failed > 0 ? `, ${failed} failed` : ""
      }`,
      variant: failed > 0 ? "destructive" : "default",
    });
  };


  return (
    <Box sx={{ maxWidth: '56rem', mx: 'auto', display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Bulk Invitation Section - For imported staff without auth users */}
      {isLoadingStaff ? (
        <Card>
          <CardContent sx={{ pt: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
              <CircularProgress sx={{ height: 32, width: 32, color: 'text.secondary' }} />
              <Box component="span" sx={{ ml: 1, color: 'text.secondary' }}>Loading imported staff...</Box>
            </Box>
          </CardContent>
        </Card>
      ) : importedStaff.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Imported Staff Pending Invitations</CardTitle>
            <CardDescription>
              {importedStaff.length} staff members imported but not yet invited to the system
            </CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Alert>
              <InfoIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                These staff were imported in Step 6 but don&apos;t have login credentials yet.
                Select staff below and send invitations via your preferred channel.
              </AlertDescription>
            </Alert>

            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Button variant="outline" size="sm" onClick={toggleSelectAll}>
                {selectedUsers.size === importedStaff.length ? "Deselect All" : "Select All"}
              </Button>
              <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                {selectedUsers.size} selected
              </Box>
            </Box>

            <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead sx={{ width: 48 }}>
                      <Checkbox
                        checked={selectedUsers.size === importedStaff.length && importedStaff.length > 0}
                        onCheckedChange={toggleSelectAll}
                      />
                    </TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Role</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {importedStaff.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell>
                        <Checkbox
                          checked={selectedUsers.has(user.id)}
                          onCheckedChange={() => toggleUser(user.id)}
                        />
                      </TableCell>
                      <TableCell sx={{ fontWeight: 500 }}>{user.full_name}</TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>{user.phone || "-"}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{user.role}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>

            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
              <Box sx={{ flex: 1 }}>
                <Label htmlFor="bulkChannel">Invitation Channel</Label>
                <Select value={bulkChannel} onValueChange={(v) => setBulkChannel(v as typeof bulkChannel)}>
                  <SelectTrigger id="bulkChannel">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="email">Email</SelectItem>
                    <SelectItem value="sms">SMS</SelectItem>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  </SelectContent>
                </Select>
              </Box>

              <Box sx={{ pt: 3 }}>
                <Button onClick={sendBulkInvites} disabled={selectedUsers.size === 0 || isSendingBulk}>
                  {isSendingBulk ? (
                    <>
                      <CircularProgress sx={{ mr: 1, height: 16, width: 16 }} />
                      Sending...
                    </>
                  ) : (
                    <>
                      <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
                      Send {selectedUsers.size} Invitations
                    </>
                  )}
                </Button>
              </Box>
            </Box>

            {isSendingBulk && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                  <span>Sending invitations...</span>
                  <span>{Math.round(bulkProgress)}%</span>
                </Box>
                <Progress value={bulkProgress} />
              </Box>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* Manual Invitation Card */}
      <Card>

        <CardHeader>
          <CardTitle>Invite Team Members</CardTitle>
          <CardDescription>
            Add staff members with complete profile information. Multi-step wizard collects the same data as bulk import for consistent profiles.
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Show error alert if trying to send without invites */}
          {sendError && invites.length === 0 && (
            <Alert variant="destructive" data-testid="send-error-alert">
              <InfoIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                {sendError}
              </AlertDescription>
            </Alert>
          )}

          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1.5, alignItems: 'center', justifyContent: 'center', py: 2 }}>
            <Button
              type="button"
              onClick={() => setWizardOpen(true)}
              size="lg"
              sx={{ width: { xs: '100%', sm: 'auto' } }}
            >
              <AddIcon sx={{ height: 20, width: 20, mr: 1 }} />
              Add team member
            </Button>
            <Button 
              type="button" 
              variant="outline" 
              size="lg"
              onClick={bulkImport}
              sx={{ width: { xs: '100%', sm: 'auto' } }}
            >
              Bulk Import
            </Button>
          </Box>

          {invites.length > 0 && (
            <>
              <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Channel</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead sx={{ width: 50 }}></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invites.map((invite) => (
                      <TableRow key={invite.id}>
                        <TableCell sx={{ fontWeight: 500 }}>
                          {invite.email}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {USER_ROLES.find((r) => r.value === invite.role)
                              ?.label || invite.role}
                          </Badge>
                        </TableCell>
                        <TableCell>{invite.channel}</TableCell>
                        <TableCell>
                          {invite.status === "sent" && (
                            <Badge variant="default" data-testid="invite-status-sent">
                              <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                              Sent
                            </Badge>
                          )}
                          {invite.status === "failed" && (
                            <Badge variant="destructive" data-testid="invite-status-failed">
                              Failed
                            </Badge>
                          )}
                          {(invite.status === "pending" || !invite.status) && (
                            <Badge variant="secondary" data-testid="invite-status-pending">
                              Pending
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {invite.status === "pending" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => removeInvite(invite.id)}
                              aria-label={`Remove invitation for ${invite.email}`}
                            >
                              <DeleteIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>

              {sentCount > 0 && (
                <Alert>
                  <CheckCircleIcon sx={{ height: 16, width: 16 }} />
                  <AlertDescription>
                    Successfully sent {sentCount} invitations
                  </AlertDescription>
                </Alert>
              )}

              {/* Show error alert if trying to send without invites */}
              {sendError && (
                <Alert variant="destructive" data-testid="send-error-alert">
                  <InfoIcon sx={{ height: 16, width: 16 }} />
                  <AlertDescription>
                    {sendError}
                  </AlertDescription>
                </Alert>
              )}

              {/* Show error alert if any invites failed */}
              {invites.some((inv) => inv.status === "failed") && (
                <Alert variant="destructive">
                  <InfoIcon sx={{ height: 16, width: 16 }} />
                  <AlertDescription>
                    Some invitations failed to send. Please check and retry.
                  </AlertDescription>
                </Alert>
              )}

              <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                <Button
                  onClick={sendInvites}
                  disabled={
                    isSending ||
                    invites.every((inv) => inv.status !== "pending")
                  }
                  data-testid="send-invitations-button"
                >
                  {isSending ? (
                    <>
                      <CircularProgress sx={{ mr: 1, height: 16, width: 16 }} />
                      Sending...
                    </>
                  ) : (
                    <>
                      <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
                      {invites.some((inv) => inv.status === "failed") 
                        ? "Retry Failed Invites" 
                        : invites.length > 0
                        ? "Send All Invites"
                        : "Send invitations"}
                    </>
                  )}
                </Button>
              </Box>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1 }}>
            {onSkip && (
              <Button
                variant="outline"
                onClick={() => onSkip("Will invite manually")}
              >
                Skip for Now
              </Button>
            )}
            <Button onClick={onNext}>Continue</Button>
          </Box>
        </CardContent>
      </Card>

      {/* Invite User Wizard Dialog */}
      <InviteUserWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onSave={addInviteFromWizard}
        departments={departments}
        classes={classes}
      />

      <BulkUserImportDialog
        open={bulkImportOpen}
        onOpenChange={setBulkImportOpen}
      />
    </Box>
  );
}
