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
import { supabase } from "@/integrations/supabase/client";

interface CommunicationSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommunicationSettingsDialog({
  open,
  onOpenChange,
}: CommunicationSettingsDialogProps) {
  const { data: settings } = useCommunicationSettings();
  const { data: permissions } = useCommunicationPermissions();
  const updateSettings = useUpdateCommunicationSettings();
  const updatePermission = useUpdateCommunicationPermission();
  const { profile } = useAuth();

  const [institutionLevel, setInstitutionLevel] = useState<string>("");

  useEffect(() => {
    const fetchInstitutionLevel = async () => {
      if (!profile?.tenant_id) return;

      const { data } = await supabase
        .from("tenants")
        .select("institution_level")
        .eq("id", profile.tenant_id)
        .single();

      if (data?.institution_level) {
        setInstitutionLevel(data.institution_level);
      }
    };

    fetchInstitutionLevel();
  }, [profile?.tenant_id]);

  const hasParents = ["primary", "secondary", "high_school"].includes(
    institutionLevel
  );
  const isUniversity = ["university", "college"].includes(institutionLevel);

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
    await updateSettings.mutateAsync(globalSettings);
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
    
    return (
      permissions?.find(
        (p: PermissionRecord) => p.role === role && p.channel === "email"
      ) || {
        role,
        channel: "email",
        can_send: false,
        can_broadcast: false,
        requires_approval: false,
      }
    );
  };

  const roles = getRelevantRoles();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Communication Settings</DialogTitle>
          <DialogDescription>
            Configure communication policies and permissions
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="general" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="general">
              <SecurityIcon className="mr-2 h-4 w-4" />
              General Policies
            </TabsTrigger>
            <TabsTrigger value="permissions">
              <PeopleIcon className="mr-2 h-4 w-4" />
              Role Permissions
            </TabsTrigger>
          </TabsList>

          <TabsContent value="general">
            <ScrollArea className="h-[50vh] pr-4">
              <div className="space-y-6 py-4">
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Global Policies</h3>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Require Global Approval</Label>
                      <p className="text-sm text-muted-foreground">
                        If enabled, all communication requires approval by an
                        admin unless exempted by role
                      </p>
                    </div>
                    <Switch
                      checked={globalSettings.require_approval}
                      onCheckedChange={(checked) =>
                        setGlobalSettings({
                          ...globalSettings,
                          require_approval: checked,
                        })
                      }
                    />
                  </div>
                </div>

                <Separator />

                <div className="bg-muted/50 p-4 rounded-lg">
                  <h4 className="text-sm font-medium mb-2">
                    Note on Permissions
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    Detailed sender/recipient restrictions (e.g. "Primary
                    Teachers can only message Parents") are automatically
                    enforced based on the system's class and course enrollment
                    structure. Use the Role Permissions tab to control which
                    roles can send messages at all.
                  </p>
                </div>
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="permissions">
            <ScrollArea className="h-[50vh] pr-4">
              <div className="space-y-4 py-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">
                    Configure sending capabilities for each role
                  </p>
                </div>

                {roles.map((role) => {
                  const perm = getPermission(role);
                  const isPending = updatePermission.isPending;

                  return (
                    <div key={role} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <p className="font-medium">
                            {roleLabels[role] || role}
                          </p>
                        </div>
                        <div className="flex gap-4">
                          <div className="flex items-center gap-2">
                            <Label className="text-xs">Can Send</Label>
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
                          </div>
                          <div className="flex items-center gap-2">
                            <Label className="text-xs">Can Broadcast</Label>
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
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button
            onClick={handleSaveGlobal}
            disabled={updateSettings.isPending}
          >
            {updateSettings.isPending && (
              <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
            )}
            Save Global Settings
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
