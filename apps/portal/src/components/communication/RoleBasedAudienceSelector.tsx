import { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import InfoIcon from "@mui/icons-material/Info";
import PeopleIcon from "@mui/icons-material/People";
import SecurityIcon from "@mui/icons-material/Security";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { useAllowedRecipients } from "@/hooks/useCommunicationPermissions";
import { useClassSections } from "@/hooks/useAcademicData";
import { useDepartments } from "@/hooks/queries/useStaff";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface RoleBasedAudienceSelectorProps {
  onAudienceChange: (audience: {
    recipientRole: string;
    scope?: string;
    scopeId?: string;
    estimatedCount: number;
  }) => void;
}

const roleLabels: Record<string, string> = {
  admin: "Administrators",
  principal: "Principal",
  hod: "Heads of Department",
  teacher: "Teachers",
  parent: "Parents",
  student: "Students",
  finance: "Finance Staff",
  exam_officer: "Exam Officers",
};

const scopeLabels: Record<string, string> = {
  department: "Select Department",
  class: "Select Class",
  own_students: "Your Students Only",
  own_class: "Your Class Only",
};

export function RoleBasedAudienceSelector({
  onAudienceChange,
}: RoleBasedAudienceSelectorProps) {
  const { roles } = useAuth();
  const { data: allowedRecipients } = useAllowedRecipients();
  const { data: classes } = useClassSections();
  const { data: departments } = useDepartments();

  const [selectedRecipientRole, setSelectedRecipientRole] =
    useState<string>("");
  const [scopeType] = useState<string>("");
  const [scopeId, setScopeId] = useState<string>("");

  // Get unique recipient roles user can send to
  // Since permissions are sender-based, we'll allow selecting from all defined roles for now
  // In a real scenario, this might need to be filtered based on specific business rules
  const availableRecipientRoles = Object.keys(roleLabels);

  // Get generic permission for the user (using the first available permission that allows sending)
  // We look for any permission that allows sending or broadcasting
  const permissionData = allowedRecipients?.find(
    (p) => p.can_send || p.can_broadcast
  );

  // Map the DB permission to the shape expected by the UI
  // Default scope_restriction is undefined unless we derive it from role
  const selectedPermission = permissionData
    ? {
        scope_restriction:
          permissionData.role === "teacher"
            ? "own_students"
            : (undefined as
                | "department"
                | "class"
                | "own_students"
                | "own_class"
                | undefined),
        can_send_bulk: permissionData.can_broadcast,
        requires_approval: permissionData.requires_approval,
      }
    : undefined;

  useEffect(() => {
    // Estimate recipient count and notify parent
    if (selectedRecipientRole) {
      let estimatedCount = 0;

      // This is a simplified estimation
      // In real app, would query actual counts based on scope
      if (selectedRecipientRole === "parent") estimatedCount = 100;
      else if (selectedRecipientRole === "teacher") estimatedCount = 30;
      else if (selectedRecipientRole === "student") estimatedCount = 500;
      else estimatedCount = 10;

      onAudienceChange({
        recipientRole: selectedRecipientRole,
        scope: scopeType,
        scopeId: scopeId,
        estimatedCount,
      });
    }
  }, [selectedRecipientRole, scopeType, scopeId, onAudienceChange]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label>Send To *</Label>
        <Select
          value={selectedRecipientRole}
          onValueChange={setSelectedRecipientRole}
        >
          <SelectTrigger sx={{ bgcolor: 'background.default' }}>
            <SelectValue placeholder="Select recipient group" />
          </SelectTrigger>
          <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}>
            {availableRecipientRoles.length === 0 ? (
              <Box sx={{ p: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                No communication permissions configured
              </Box>
            ) : (
              availableRecipientRoles.map((role) => (
                <SelectItem key={role} value={role}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <PeopleIcon sx={{ height: 16, width: 16 }} />
                    {roleLabels[role] || role}
                  </Box>
                </SelectItem>
              ))
            )}
          </SelectContent>
        </Select>
      </Box>

      {/* Show scope restrictions */}
      {selectedPermission?.scope_restriction && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>{scopeLabels[selectedPermission.scope_restriction]}</Label>

          {selectedPermission.scope_restriction === "department" && (
            <Select value={scopeId} onValueChange={setScopeId}>
              <SelectTrigger sx={{ bgcolor: 'background.default' }}>
                <SelectValue placeholder="Select department" />
              </SelectTrigger>
              <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}>
                {departments?.map((dept: { id: string; name: string }) => (
                  <SelectItem key={dept.id} value={dept.id}>
                    {dept.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {selectedPermission.scope_restriction === "class" && (
            <Select value={scopeId} onValueChange={setScopeId}>
              <SelectTrigger sx={{ bgcolor: 'background.default' }}>
                <SelectValue placeholder="Select class" />
              </SelectTrigger>
              <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}>
                {classes?.map((cls: { id: string; name: string }) => (
                  <SelectItem key={cls.id} value={cls.id}>
                    {cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {(selectedPermission.scope_restriction === "own_students" ||
            selectedPermission.scope_restriction === "own_class") && (
            <Alert>
              <InfoIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                Messages will only be sent to{" "}
                {selectedPermission.scope_restriction === "own_students"
                  ? "students you teach"
                  : "students in your class"}
              </AlertDescription>
            </Alert>
          )}
        </Box>
      )}

      {/* Permission info */}
      {selectedPermission && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
          <SecurityIcon sx={{ height: 16, width: 16 }} />
          <Box component="span">
            Permission:{" "}
            {selectedPermission.can_send_bulk
              ? "Bulk messaging"
              : "Direct messaging only"}
            {selectedPermission.requires_approval && " (Requires approval)"}
          </Box>
        </Box>
      )}

      {/* Show user's roles for context */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Your roles:</Box>
        {roles.map((role) => (
          <Badge key={role.role} variant="outline">
            {roleLabels[role.role] || role.role}
          </Badge>
        ))}
      </Box>
    </Box>
  );
}
