import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useRoleHierarchy } from "@/hooks/useRoleHierarchy";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useState } from "react";

/**
 * Role Switcher Component
 * Allows multi-role users to switch their active role context
 */
export function RoleSwitcher() {
  const { userRoles, roleHierarchy } = useRoleHierarchy();
  const [activeRole, setActiveRole] = useState<string>(
    (userRoles as Array<{ role: string }> | undefined)?.[0]?.role || ""
  );

  // Only show if user has multiple roles
  if (!userRoles || userRoles.length <= 1) {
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
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Active Role:</Typography>
      <Select value={activeRole} onValueChange={setActiveRole}>
        <SelectTrigger sx={{ width: '200px' }}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(userRoles as Array<{ role: string; school_id?: string | null }> | undefined)?.map((roleAssignment) => {
            const level = getRoleLevel(roleAssignment.role);
            return (
              <SelectItem
                key={`${roleAssignment.role}-${roleAssignment.school_id || ""}`}
                value={roleAssignment.role}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <span>{getRoleDisplay(roleAssignment.role)}</span>
                  <Typography component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    Lv.{level}
                  </Typography>
                </Box>
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
    </Box>
  );
}
