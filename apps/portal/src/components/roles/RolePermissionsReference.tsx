import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import SecurityIcon from "@mui/icons-material/Security";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useQuery } from "@tanstack/react-query";
import { fetchRoleDescriptions } from "@/lib/api/settings";
import { Box } from "@mui/material";

interface RoleDescription {
  role: string;
  display_name: string;
  description: string;
  hierarchy_level: number;
  permissions: string[];
}

export function RolePermissionsReference() {
  const { data: roles, isLoading } = useQuery({
    queryKey: ["role-descriptions"],
    queryFn: async () => {
      const data = await fetchRoleDescriptions();
      return (data || []).map((item) => ({
        role: item.role_key,
        display_name: item.role_name,
        description: item.description,
        hierarchy_level: item.hierarchy_level,
        permissions: item.permissions || []
      })) as RoleDescription[];
    },
  });

  if (isLoading) {
    return <Box sx={{ textAlign: 'center', p: 4 }}>Loading role definitions...</Box>;
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
        <SecurityIcon sx={{ height: 20, width: 20 }} />
        <Box component="h2" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Role Definitions &amp; Permissions</Box>
      </Box>
      <Box component="p" sx={{ color: 'text.secondary', mb: 3 }}>
        Clear role hierarchy and permissions for your school management system.
        Users can be assigned multiple roles simultaneously.
      </Box>

      <ScrollArea sx={{ height: '600px', pr: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {roles?.map((role) => (
            <Card key={role.role} sx={{ borderLeft: '4px solid', borderLeftColor: 'primary.main' }}>
              <CardHeader>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {role.display_name}
                      <Badge variant="outline">Level {role.hierarchy_level}</Badge>
                    </CardTitle>
                    <CardDescription>{role.description}</CardDescription>
                  </Box>
                </Box>
              </CardHeader>
              <CardContent>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <div>
                    <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, mb: 1 }}>Key Permissions:</Box>
                    <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, 1fr)' }, gap: 1 }}>
                      {role.permissions.map((permission, idx) => (
                        <Box key={idx} sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem' }}>
                          <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                          <Box component="span" sx={{ color: 'text.secondary' }}>
                            {permission.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
                          </Box>
                        </Box>
                      ))}
                    </Box>
                  </div>
                </Box>
              </CardContent>
            </Card>
          ))}
        </Box>
      </ScrollArea>

      <Card sx={{ mt: 3, bgcolor: 'action.hover' }}>
        <CardHeader>
          <CardTitle sx={{ fontSize: '1.125rem' }}>Multi-Role Users</CardTitle>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <div>
            <Box component="p" sx={{ fontWeight: 500 }}>Standalone School Principal</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Automatically assigned <Badge variant="outline">Admin</Badge> + <Badge variant="outline">Principal</Badge> roles for complete control
            </Box>
          </div>
          <div>
            <Box component="p" sx={{ fontWeight: 500 }}>Teacher + HOD</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Regular teaching duties plus department-wide management and grade verification
            </Box>
          </div>
          <div>
            <Box component="p" sx={{ fontWeight: 500 }}>Admin + Principal</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Common in small schools: Technical administration combined with academic leadership
            </Box>
          </div>
        </CardContent>
      </Card>
    </Box>
  );
}
