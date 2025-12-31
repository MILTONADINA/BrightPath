import { useState, useEffect } from "react";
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
import { useToast } from "@/hooks/use-toast";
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
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data: profile } = await supabase
          .from('profiles')
          .select('tenant_id')
          .eq('id', user.id)
          .single();

        if (profile?.tenant_id) {
          // Load departments
          const { data: depts } = await supabase
            .from('departments')
            .select('id, name')
            .eq('tenant_id', profile.tenant_id)
            .order('name');
          
          if (depts) setDepartments(depts);

          // Load classes
          const { data: cls } = await supabase
            .from('class_sections')
            .select('id, name')
            .eq('tenant_id', profile.tenant_id)
            .order('name');
          
          if (cls) setClasses(cls);
        }
      } catch (error) {
        console.error('Failed to load reference data:', error);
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
      const {
        data: { user },
      } = await supabase.auth.getUser();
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
          const { data: profile } = await supabase
            .from('profiles')
            .select('tenant_id, school_id')
            .eq('id', user.id)
            .single();

          if (!profile?.tenant_id) {
            throw new Error('No tenant context');
          }

          // STEP 1: Create complete profile record (like bulk import!)
          const profileId = crypto.randomUUID();
          const { error: profileError } = await supabase
            .from('profiles')
           .insert({
              id: profileId,
              tenant_id: profile.tenant_id,
              school_id: profile.school_id,
              full_name: invite.full_name || invite.email.split('@')[0],
              email: invite.email,
              phone: invite.phone,
              date_of_birth: invite.date_of_birth,
              gender: invite.gender,
            });

          if (profileError) {
            throw new Error(`Profile creation failed: ${profileError.message}`);
          }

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
              console.error('Failed to create staff record:', error);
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
            console.error('Failed to assign user role:', error);
          }

          // STEP 4: NOW send invitation (profile already exists!)
          const tempPassword =
            Math.random().toString(36).slice(-8) +
            Math.random().toString(36).slice(-8).toUpperCase() +
            "!@#";

          const { data, error: inviteError } = await supabase.functions.invoke(
            "create-invitation",
            {
              body: {
                email: invite.email,
                role: invite.role,
                display_name: invite.full_name || invite.email.split("@")[0],
                temp_password: tempPassword,
                phone: invite.phone,
                channel: invite.channel,
                expires_in_hours: 168, // 7 days
              },
            }
          );

          if (inviteError || !data?.success) {
            throw new Error(
              data?.error ||
                inviteError?.message ||
                "Failed to create invitation"
            );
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
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .single();

      if (!profile?.tenant_id) return;

      const { data: staff, error } = await supabase.rpc(
        "get_imported_staff_without_auth",
        {
          p_tenant_id: profile.tenant_id,
        }
      );

      if (error) {
        console.error("Error loading imported staff:", error);
        return;
      }

      setImportedStaff(staff || []);
    } catch (error) {
      console.error("Error in loadImportedStaff:", error);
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

        const { data, error } = await supabase.functions.invoke(
          "create-invitation",
          {
            body: {
              email: user.email,
              role: user.role,
              username: user.email.split("@")[0],
              display_name: user.full_name,
              temp_password: tempPassword,
              invitation_token: invitationToken,
              expires_at: new Date(
                Date.now() + 7 * 24 * 60 * 60 * 1000
              ).toISOString(),
              channel: bulkChannel,
            },
          }
        );

        if (!error && data?.success) {
          success++;
        } else {
          failed++;
        }
      } catch (error) {
        failed++;
        console.error(`Failed to invite ${user.email}:`, error);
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
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Bulk Invitation Section - For imported staff without auth users */}
      {isLoadingStaff ? (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-center py-8">
              <CircularProgress className="h-8 w-8 animate-spin text-muted-foreground" />
              <span className="ml-2 text-muted-foreground">Loading imported staff...</span>
            </div>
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
          <CardContent className="space-y-4">
            <Alert>
              <InfoIcon className="h-4 w-4" />
              <AlertDescription>
                These staff were imported in Step 6 but don&apos;t have login credentials yet.
                Select staff below and send invitations via your preferred channel.
              </AlertDescription>
            </Alert>

            <div className="flex justify-between items-center">
              <Button variant="outline" size="sm" onClick={toggleSelectAll}>
                {selectedUsers.size === importedStaff.length ? "Deselect All" : "Select All"}
              </Button>
              <span className="text-sm text-muted-foreground">
                {selectedUsers.size} selected
              </span>
            </div>

            <div className="border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">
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
                      <TableCell className="font-medium">{user.full_name}</TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>{user.phone || "-"}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{user.role}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex gap-2 items-center">
              <div className="flex-1">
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
              </div>

              <div className="pt-6">
                <Button onClick={sendBulkInvites} disabled={selectedUsers.size === 0 || isSendingBulk}>
                  {isSendingBulk ? (
                    <>
                      <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <SendIcon className="mr-2 h-4 w-4" />
                      Send {selectedUsers.size} Invitations
                    </>
                  )}
                </Button>
              </div>
            </div>

            {isSendingBulk && (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Sending invitations...</span>
                  <span>{Math.round(bulkProgress)}%</span>
                </div>
                <Progress value={bulkProgress} />
              </div>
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
        <CardContent className="space-y-6">
          {/* Show error alert if trying to send without invites */}
          {sendError && invites.length === 0 && (
            <Alert variant="destructive" data-testid="send-error-alert">
              <InfoIcon className="h-4 w-4" />
              <AlertDescription>
                {sendError}
              </AlertDescription>
            </Alert>
          )}

          <div className="flex flex-col sm:flex-row gap-3 items-center justify-center py-4">
            <Button
              type="button"
              onClick={() => setWizardOpen(true)}
              size="lg"
              className="w-full sm:w-auto"
            >
              <AddIcon className="h-5 w-5 mr-2" />
              Add team member
            </Button>
            <Button 
              type="button" 
              variant="outline" 
              size="lg"
              onClick={bulkImport}
              className="w-full sm:w-auto"
            >
              Bulk Import
            </Button>
          </div>

          {invites.length > 0 && (
            <>
              <div className="border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Channel</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="w-[50px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invites.map((invite) => (
                      <TableRow key={invite.id}>
                        <TableCell className="font-medium">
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
                              <CheckCircleIcon className="h-3 w-3 mr-1" />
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
                              <DeleteIcon className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {sentCount > 0 && (
                <Alert>
                  <CheckCircleIcon className="h-4 w-4" />
                  <AlertDescription>
                    Successfully sent {sentCount} invitations
                  </AlertDescription>
                </Alert>
              )}

              {/* Show error alert if trying to send without invites */}
              {sendError && (
                <Alert variant="destructive" data-testid="send-error-alert">
                  <InfoIcon className="h-4 w-4" />
                  <AlertDescription>
                    {sendError}
                  </AlertDescription>
                </Alert>
              )}

              {/* Show error alert if any invites failed */}
              {invites.some((inv) => inv.status === "failed") && (
                <Alert variant="destructive">
                  <InfoIcon className="h-4 w-4" />
                  <AlertDescription>
                    Some invitations failed to send. Please check and retry.
                  </AlertDescription>
                </Alert>
              )}

              <div className="flex gap-2 justify-end">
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
                      <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <SendIcon className="mr-2 h-4 w-4" />
                      {invites.some((inv) => inv.status === "failed") 
                        ? "Retry Failed Invites" 
                        : invites.length > 0
                        ? "Send All Invites"
                        : "Send invitations"}
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-end gap-2">
            {onSkip && (
              <Button
                variant="outline"
                onClick={() => onSkip("Will invite manually")}
              >
                Skip for Now
              </Button>
            )}
            <Button onClick={onNext}>Continue</Button>
          </div>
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
    </div>
  );
}
