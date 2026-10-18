import { useState, useEffect } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import PeopleIcon from "@mui/icons-material/People";
import SecurityIcon from "@mui/icons-material/Security";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useCommunicationSettings,
  useUpdateCommunicationSettings,
  useCommunicationPermissions,
  useUpdateCommunicationPermission,
} from "@/hooks/useCommunicationPermissions";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/contexts/AuthContext";
import { fetchTenantInstitutionLevel } from "@/lib/api/communication";
import { Box } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";

interface CommunicationSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommunicationSettingsDialog({
  open,
  onOpenChange,
}: CommunicationSettingsDialogProps) {
  const settingsQuery = useCommunicationSettings();
  const permissionsQuery = useCommunicationPermissions();
  const { data: settings } = settingsQuery;
  const { data: permissions } = permissionsQuery;
  const updateSettings = useUpdateCommunicationSettings();
  const updatePermission = useUpdateCommunicationPermission();
  const { profile } = useAuth();

  const institutionQuery = useQuery({
    queryKey: ["communication-institution-level", profile?.tenant_id],
    enabled: open && !!profile?.tenant_id,
    queryFn: async () => {
      const level = await fetchTenantInstitutionLevel();
      if (!level) throw new Error("Institution level is unavailable");
      return level;
    },
  });
  const institutionLevel = institutionQuery.data;

  const hasParents = ["primary", "secondary", "high_school"].includes(
    institutionLevel ?? ""
  );
  const isUniversity = ["university", "college"].includes(institutionLevel ?? "");

  const [globalSettings, setGlobalSettings] = useState({
    require_approval: false,
  });

  useEffect(() => {
    if (settings) {
      setGlobalSettings({
        require_approval: settings.require_approval ?? false,
      });
    }
  }, [settings]);

  const handleSaveGlobal = async () => {
    try {
      await updateSettings.mutateAsync(globalSettings);
    } catch {
      // useUpdateCommunicationSettings onError already shows the failure toast.
    }
  };

  const roleLabels: Record<string, string> = {
    admin: "Admin",
    principal: isUniversity ? "Vice Chancellor" : "Principal",
    hod: isUniversity ? "Dean" : "Head of Department",
    teacher: isUniversity ? "Lecturer" : "Teacher",
    parent: hasParents ? "Parent/Guardian" : "Student Contact",
    student: "Student",
    finance: "Finance",
    exam_officer: isUniversity ? "Examinations Officer" : "Exam Officer",
  };

  const getRelevantRoles = () => {
    const baseRoles = [
      "admin",
      "principal",
      "hod",
      "teacher",
      "student",
      "finance",
      "exam_officer",
    ];
    if (hasParents) {
      baseRoles.push("parent");
    }
    return baseRoles;
  };

  // Helper to find permission for a role (defaulting to email channel for now as primary switch)
  const getPermission = (role: string) => {
    interface PermissionRecord {
      role: string;
      channel: string;
      can_send?: boolean | null;
      can_broadcast?: boolean | null;
      requires_approval?: boolean | null;
    }

    return permissions?.find(
      (p: PermissionRecord) => p.role === role && p.channel === "email"
    );
  };

  const roles = getRelevantRoles();
  const readError = settingsQuery.error ?? permissionsQuery.error ?? institutionQuery.error;
  const isReadLoading = settingsQuery.isLoading || permissionsQuery.isLoading || institutionQuery.isLoading;
  const retryReads = () => void Promise.all([
    settingsQuery.refetch(), permissionsQuery.refetch(), institutionQuery.refetch(),
  ]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '4xl', maxHeight: '90vh' }}>
        <DialogHeader>
          <DialogTitle>Communication Settings</DialogTitle>
          <DialogDescription>
            Configure communication policies and permissions
          </DialogDescription>
        </DialogHeader>

        {isReadLoading ? (
          <LoadingSpinner text="Loading communication settings..." />
        ) : readError ? (
          <ErrorState error={readError} title="Communication settings unavailable" retry={retryReads} />
        ) : (
        <Tabs defaultValue="general" sx={{ width: '100%' }}>
          <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <TabsTrigger value="general">
              <SecurityIcon sx={{ mr: 1, height: 16, width: 16 }} />
              General Policies
            </TabsTrigger>
            <TabsTrigger value="permissions">
              <PeopleIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Role Permissions
            </TabsTrigger>
          </TabsList>

          <TabsContent value="general">
            <ScrollArea sx={{ height: '50vh', pr: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, py: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Global Policies</Box>

                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                      <Label>Require Global Approval</Label>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        If enabled, all communication requires approval by an
                        admin unless exempted by role
                      </Box>
                    </Box>
                    <Switch
                      checked={globalSettings.require_approval}
                      onCheckedChange={(checked) =>
                        setGlobalSettings({
                          ...globalSettings,
                          require_approval: checked,
                        })
                      }
                    />
                  </Box>
                </Box>

                <Separator />

                <Box sx={{ p: 2, borderRadius: 2, bgcolor: 'action.selected' }}>
                  <Box component="h4" sx={{ fontSize: '0.875rem', fontWeight: 500, mb: 1 }}>
                    Note on Permissions
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Detailed sender/recipient restrictions (e.g. "Primary
                    Teachers can only message Parents") are automatically
                    enforced based on the system's class and course enrollment
                    structure. Use the Role Permissions tab to control which
                    roles can send messages at all.
                  </Box>
                </Box>
              </Box>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="permissions">
            <ScrollArea sx={{ height: '50vh', pr: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Configure sending capabilities for each role
                  </Box>
                </Box>

                {roles.map((role) => {
                  const perm = getPermission(role);
                  const isPending = updatePermission.isPending;

                  return (
                    <Box key={role} sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Box sx={{ flex: 1 }}>
                          <Box component="p" sx={{ fontWeight: 500 }}>
                            {roleLabels[role] || role}
                          </Box>
                        </Box>
                        {!perm ? (
                          <Box sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>
                            Not configured — system defaults apply
                          </Box>
                        ) : (
                        <Box sx={{ display: 'flex', gap: 2 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Label sx={{ fontSize: '0.75rem' }}>Can Send</Label>
                            <Switch
                              checked={perm.can_send ?? false}
                              disabled={isPending}
                              onCheckedChange={(checked) =>
                                updatePermission.mutate({
                                  role,
                                  channel: "email",
                                  permissions: { can_send: checked },
                                })
                              }
                            />
                          </Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Label sx={{ fontSize: '0.75rem' }}>Can Broadcast</Label>
                            <Switch
                              checked={perm.can_broadcast ?? false}
                              disabled={isPending}
                              onCheckedChange={(checked) =>
                                updatePermission.mutate({
                                  role,
                                  channel: "email",
                                  permissions: { can_broadcast: checked },
                                })
                              }
                            />
                          </Box>
                        </Box>
                        )}
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            </ScrollArea>
          </TabsContent>
        </Tabs>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button
            onClick={() => { void handleSaveGlobal(); }}
            disabled={updateSettings.isPending || isReadLoading || !!readError || !settings}
          >
            {updateSettings.isPending && (
              <CircularProgress size={16} sx={{ mr: 1 }} />
            )}
            Save Global Settings
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
