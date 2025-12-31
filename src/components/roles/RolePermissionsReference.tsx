import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import SecurityIcon from "@mui/icons-material/Security";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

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
      const { data, error } = await supabase
        .from("role_descriptions")
        .select("role_name, role_key, description, hierarchy_level, permissions")
        .order("hierarchy_level", { ascending: false });

      if (error) throw error;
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
    return <div className="text-center p-8">Loading role definitions...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-4">
        <SecurityIcon className="h-5 w-5" />
        <h2 className="text-2xl font-bold">Role Definitions & Permissions</h2>
      </div>
      <p className="text-muted-foreground mb-6">
        Clear role hierarchy and permissions for your school management system.
        Users can be assigned multiple roles simultaneously.
      </p>

      <ScrollArea className="h-[600px] pr-4">
        <div className="space-y-4">
          {roles?.map((role) => (
            <Card key={role.role} className="border-l-4 border-l-primary">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <CardTitle className="flex items-center gap-2">
                      {role.display_name}
                      <Badge variant="outline">Level {role.hierarchy_level}</Badge>
                    </CardTitle>
                    <CardDescription>{role.description}</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-medium mb-2">Key Permissions:</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {role.permissions.map((permission, idx) => (
                        <div key={idx} className="flex items-center gap-2 text-sm">
                          <CheckCircleIcon className="h-4 w-4 text-green-600" />
                          <span className="text-muted-foreground">
                            {permission.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </ScrollArea>

      <Card className="mt-6 bg-muted/50">
        <CardHeader>
          <CardTitle className="text-lg">Multi-Role Users</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <p className="font-medium">Standalone School Principal</p>
            <p className="text-sm text-muted-foreground">
              Automatically assigned <Badge variant="outline">Admin</Badge> + <Badge variant="outline">Principal</Badge> roles for complete control
            </p>
          </div>
          <div>
            <p className="font-medium">Teacher + HOD</p>
            <p className="text-sm text-muted-foreground">
              Regular teaching duties plus department-wide management and grade verification
            </p>
          </div>
          <div>
            <p className="font-medium">Admin + Principal</p>
            <p className="text-sm text-muted-foreground">
              Common in small schools: Technical administration combined with academic leadership
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
