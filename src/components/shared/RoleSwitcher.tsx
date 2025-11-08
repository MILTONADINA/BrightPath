import { useRoleHierarchy } from "@/hooks/useRoleHierarchy";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";

/**
 * Role Switcher Component
 * Allows multi-role users to switch their active role context
 */
export function RoleSwitcher() {
  const { userRoles, roleHierarchy } = useRoleHierarchy();
  const [activeRole, setActiveRole] = useState<string>(((userRoles as any)?.[0]?.role as string) || "");

  // Only show if user has multiple roles
  if (!userRoles || (userRoles as any).length <= 1) {
    return null;
  }

  // Get role display info
  const getRoleDisplay = (roleName: string) => {
    const hierarchy = roleHierarchy?.find((r) => r.role === roleName);
    return hierarchy?.display_name || roleName;
  };

  const getRoleLevel = (roleName: string) => {
    const hierarchy = roleHierarchy?.find((r) => r.role === roleName);
    return hierarchy?.role_level || 0;
  };

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground">Active Role:</span>
      <Select value={activeRole} onValueChange={setActiveRole}>
        <SelectTrigger className="w-[200px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(userRoles as any)?.map((roleAssignment: any) => {
            const level = getRoleLevel(roleAssignment.role);
            return (
              <SelectItem
                key={`${roleAssignment.role}-${roleAssignment.school_id || ""}`}
                value={roleAssignment.role}
              >
                <div className="flex items-center gap-2">
                  <span>{getRoleDisplay(roleAssignment.role)}</span>
                  {roleAssignment.is_hod && (
                    <Badge variant="secondary" className="text-xs">
                      HOD
                    </Badge>
                  )}
                  <span className="text-xs text-muted-foreground">
                    Lv.{level}
                  </span>
                </div>
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
    </div>
  );
}
