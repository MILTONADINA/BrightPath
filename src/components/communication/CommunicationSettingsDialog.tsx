import { useState, useEffect } from "react";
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
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useCommunicationSettings,
  useUpdateCommunicationSettings,
  useCommunicationPermissions,
  useUpdateCommunicationPermission,
} from "@/hooks/useCommunicationPermissions";
import { Loader2, Shield, Users } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client.ts";

interface CommunicationSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommunicationSettingsDialog({
  open,
  onOpenChange,
}: CommunicationSettingsDialogProps) {
  const { data: settings, isLoading } = useCommunicationSettings();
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

  // Determine if institution has traditional class structure
  const hasClassTeachers = ["primary", "secondary", "high_school"].includes(institutionLevel);
  const hasParents = ["primary", "secondary", "high_school"].includes(institutionLevel);
  const isUniversity = ["university", "college"].includes(institutionLevel);

  const [formData, setFormData] = useState({
    allow_teacher_to_parents: true,
    allow_class_teacher_to_parents: true,
    allow_parents_to_teachers: true,
    allow_parents_to_class_teacher: true,
    require_principal_approval: false,
    allow_parent_to_parent: false,
    allow_student_messaging: false,
    allow_cross_department_communication: true,
    principal_can_broadcast: true,
    hod_can_broadcast_department: true,
    require_approval_for_mass_messages: true,
    approval_threshold: 50,
  });

  useEffect(() => {
    if (settings) {
      setFormData({
        allow_teacher_to_parents: settings.allow_teacher_to_parents ?? true,
        allow_class_teacher_to_parents: settings.allow_class_teacher_to_parents ?? true,
        allow_parents_to_teachers: settings.allow_parents_to_teachers ?? true,
        allow_parents_to_class_teacher: settings.allow_parents_to_class_teacher ?? true,
        require_principal_approval: settings.require_principal_approval ?? false,
        allow_parent_to_parent: settings.allow_parent_to_parent ?? false,
        allow_student_messaging: settings.allow_student_messaging ?? false,
        allow_cross_department_communication: settings.allow_cross_department_communication ?? true,
        principal_can_broadcast: settings.principal_can_broadcast ?? true,
        hod_can_broadcast_department: settings.hod_can_broadcast_department ?? true,
        require_approval_for_mass_messages: settings.require_approval_for_mass_messages ?? true,
        approval_threshold: settings.approval_threshold ?? 50,
      });
    }
  }, [settings]);

  const handleSave = async () => {
    await updateSettings.mutateAsync(formData);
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

  // Filter roles relevant to institution type
  const getRelevantRoles = () => {
    const baseRoles = ["admin", "principal", "hod", "teacher", "student", "finance", "exam_officer"];
    
    if (hasParents) {
      baseRoles.push("parent");
    }
    
    return baseRoles;
  };

  // Get relevant permission combinations based on institution
  const getRelevantPermissions = () => {
    if (!permissions) return [];
    
    const relevantRoles = getRelevantRoles();
    
    return permissions.filter((perm: unknown) => {
      // Filter out parent-related permissions for universities
      if (!hasParents && (perm.sender_role === "parent" || perm.recipient_role === "parent")) {
        return false;
      }
      
      // Only show permissions between relevant roles
      return relevantRoles.includes(perm.sender_role) && relevantRoles.includes(perm.recipient_role);
    });
  };

  const getScopeLabel = (scope: string) => {
    if (!scope) return null;
    
    const scopeLabels: Record<string, string> = {
      department: "Department only",
      class: hasClassTeachers ? "Class only" : "Course only",
      own_students: isUniversity ? "Own students" : "Own students",
      own_class: hasClassTeachers ? "Own class" : "Own course",
    };
    
    return scopeLabels[scope] || scope;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Communication Settings</DialogTitle>
          <DialogDescription>
            Configure who can communicate with whom in your institution
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="general" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="general">
              <Shield className="mr-2 h-4 w-4" />
              General Settings
            </TabsTrigger>
            <TabsTrigger value="permissions">
              <Users className="mr-2 h-4 w-4" />
              Role Permissions
            </TabsTrigger>
          </TabsList>

          <TabsContent value="general">
            <ScrollArea className="h-[50vh] pr-4">
              <div className="space-y-6 py-4">
                {/* Direct Communication */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Direct Communication</h3>
                  
                  {hasClassTeachers && (
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label>Class teachers can message parents</Label>
                        <p className="text-sm text-muted-foreground">
                          Allow class teachers to message all parents in their assigned class
                        </p>
                      </div>
                      <Switch
                        checked={formData.allow_class_teacher_to_parents}
                        onCheckedChange={(checked) =>
                          setFormData({ ...formData, allow_class_teacher_to_parents: checked })
                        }
                      />
                    </div>
                  )}

                  {hasParents && (
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label>Parents can message class teacher</Label>
                        <p className="text-sm text-muted-foreground">
                          Allow parents to message their child's class teacher
                        </p>
                      </div>
                      <Switch
                        checked={formData.allow_parents_to_class_teacher}
                        onCheckedChange={(checked) =>
                          setFormData({ ...formData, allow_parents_to_class_teacher: checked })
                        }
                      />
                    </div>
                  )}

                  {isUniversity && (
                    <>
                      <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                          <Label>Lecturers can message students</Label>
                          <p className="text-sm text-muted-foreground">
                            Allow lecturers to directly message students in their courses
                          </p>
                        </div>
                        <Switch
                          checked={formData.allow_teacher_to_parents}
                          onCheckedChange={(checked) =>
                            setFormData({ ...formData, allow_teacher_to_parents: checked })
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                          <Label>Students can message lecturers</Label>
                          <p className="text-sm text-muted-foreground">
                            Allow students to message their course lecturers
                          </p>
                        </div>
                        <Switch
                          checked={formData.allow_parents_to_teachers}
                          onCheckedChange={(checked) =>
                            setFormData({ ...formData, allow_parents_to_teachers: checked })
                          }
                        />
                      </div>
                    </>
                  )}

                  {hasParents && (
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label>Parents can message other parents</Label>
                        <p className="text-sm text-muted-foreground">
                          Allow parents to message other parents (usually disabled)
                        </p>
                      </div>
                      <Switch
                        checked={formData.allow_parent_to_parent}
                        onCheckedChange={(checked) =>
                          setFormData({ ...formData, allow_parent_to_parent: checked })
                        }
                      />
                    </div>
                  )}
                </div>

                <Separator />

                {/* Student Communication */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">
                    {isUniversity ? "Student Communication" : "Student Communication"}
                  </h3>
                  
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Allow student messaging</Label>
                      <p className="text-sm text-muted-foreground">
                        {isUniversity 
                          ? "Enable students to send messages to faculty and peers"
                          : "Enable students to send messages (varies by institution level)"
                        }
                      </p>
                    </div>
                    <Switch
                      checked={formData.allow_student_messaging}
                      onCheckedChange={(checked) =>
                        setFormData({ ...formData, allow_student_messaging: checked })
                      }
                    />
                  </div>
                </div>

                <Separator />

                {/* Department Communication */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">
                    {isUniversity ? "Faculty Communication" : "Department Communication"}
                  </h3>
                  
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Cross-department communication</Label>
                      <p className="text-sm text-muted-foreground">
                        {isUniversity
                          ? "Allow faculty to message faculty from other departments"
                          : "Allow teachers to message teachers from other departments"
                        }
                      </p>
                    </div>
                    <Switch
                      checked={formData.allow_cross_department_communication}
                      onCheckedChange={(checked) =>
                        setFormData({ ...formData, allow_cross_department_communication: checked })
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>
                        {isUniversity ? "Dean can broadcast to department" : "HOD can broadcast to department"}
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        {isUniversity
                          ? "Allow deans to send bulk messages to their department"
                          : "Allow HODs to send bulk messages to their department"
                        }
                      </p>
                    </div>
                    <Switch
                      checked={formData.hod_can_broadcast_department}
                      onCheckedChange={(checked) =>
                        setFormData({ ...formData, hod_can_broadcast_department: checked })
                      }
                    />
                  </div>
                </div>

                <Separator />

                {/* Approval Workflows */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Approval Workflows</h3>
                  
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Require principal approval</Label>
                      <p className="text-sm text-muted-foreground">
                        All messages must be approved by principal/admin
                      </p>
                    </div>
                    <Switch
                      checked={formData.require_principal_approval}
                      onCheckedChange={(checked) =>
                        setFormData({ ...formData, require_principal_approval: checked })
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Require approval for mass messages</Label>
                      <p className="text-sm text-muted-foreground">
                        Messages to many recipients need approval
                      </p>
                    </div>
                    <Switch
                      checked={formData.require_approval_for_mass_messages}
                      onCheckedChange={(checked) =>
                        setFormData({ ...formData, require_approval_for_mass_messages: checked })
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Approval threshold</Label>
                    <Input
                      type="number"
                      min="1"
                      value={formData.approval_threshold}
                      onChange={(e) =>
                        setFormData({ ...formData, approval_threshold: parseInt(e.target.value) })
                      }
                    />
                    <p className="text-sm text-muted-foreground">
                      Messages to more than this many recipients require approval
                    </p>
                  </div>
                </div>
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="permissions">
            <ScrollArea className="h-[50vh] pr-4">
              <div className="space-y-4 py-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">
                    Configure detailed permissions for each role combination
                  </p>
                  <div className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded">
                    {isUniversity ? "University Mode" : hasClassTeachers ? "School Mode" : "Institution Mode"}
                  </div>
                </div>
                
                {getRelevantPermissions().length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <p>No permissions configured yet.</p>
                    <p className="text-xs mt-2">Permissions will be initialized automatically for your institution type.</p>
                  </div>
                ) : (
                  getRelevantPermissions().map((perm: unknown) => (
                    <div
                      key={`${perm.sender_role}-${perm.recipient_role}`}
                      className="border rounded-lg p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <p className="font-medium">
                            {roleLabels[perm.sender_role] || perm.sender_role} → {roleLabels[perm.recipient_role] || perm.recipient_role}
                          </p>
                          {perm.scope_restriction && (
                            <p className="text-xs text-muted-foreground mt-1">
                              Scope: {getScopeLabel(perm.scope_restriction)}
                            </p>
                          )}
                        </div>
                        <div className="flex gap-4">
                          <div className="flex items-center gap-2">
                            <Label className="text-xs">Direct</Label>
                            <Switch
                              checked={perm.can_send_direct}
                              onCheckedChange={(checked) =>
                                updatePermission.mutate({
                                  senderRole: perm.sender_role,
                                  recipientRole: perm.recipient_role,
                                  permissions: { can_send_direct: checked },
                                })
                              }
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <Label className="text-xs">Bulk</Label>
                            <Switch
                              checked={perm.can_send_bulk}
                              onCheckedChange={(checked) =>
                                updatePermission.mutate({
                                  senderRole: perm.sender_role,
                                  recipientRole: perm.recipient_role,
                                  permissions: { can_send_bulk: checked },
                                })
                              }
                            />
                          </div>
                        </div>
                      </div>
                      
                      {/* Show helpful context */}
                      <div className="text-xs text-muted-foreground bg-muted/50 p-2 rounded">
                        {perm.sender_role === "teacher" && perm.recipient_role === "parent" && hasClassTeachers && (
                          <span>💡 Class teachers can message all parents in their class</span>
                        )}
                        {perm.sender_role === "teacher" && perm.recipient_role === "student" && isUniversity && (
                          <span>💡 Lecturers can message students enrolled in their courses</span>
                        )}
                        {perm.sender_role === "hod" && perm.recipient_role === "teacher" && (
                          <span>💡 {isUniversity ? "Deans" : "HODs"} can communicate with all staff in their department</span>
                        )}
                        {perm.sender_role === "principal" && (
                          <span>💡 {isUniversity ? "Vice Chancellor" : "Principal"} can broadcast to everyone</span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={updateSettings.isPending}>
            {updateSettings.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Settings
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
