/**
 * Department Staff View (HOD-scoped)
 * View staff members assigned to the HOD's department
 */

import { useHODDepartment } from "@/hooks/useHODDepartment";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import MailIcon from "@mui/icons-material/Mail";
import PhoneIcon from "@mui/icons-material/Phone";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function DepartmentStaff() {
  const { data: department, isLoading: deptLoading } = useHODDepartment();

  const { data: staff, isLoading: staffLoading } = useQuery({
    queryKey: ["department-staff", department?.id],
    queryFn: async () => {
      if (!department?.id) return [];

      const { data, error } = await supabase
        .from("staff_departments")
        .select(`
          is_primary,
          staff:staff_id(
            id,
            employee_number,
            hire_date,
            profile:profile_id(
              id,
              full_name,
              email,
              phone,
              avatar_url
            )
          )
        `)
        .eq("department_id", department.id);

      if (error) throw error;
      return data || [];
    },
    enabled: !!department?.id,
  });

  if (deptLoading || staffLoading) {
    return <LoadingSpinner size="lg" text="Loading staff..." />;
  }

  if (!department) {
    return (
      <div className="space-y-6">
        <PageHeader title="Department Staff" />
        <Alert>
          <AlertDescription>No department assigned</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${department.name} Staff`}
        description={`${staff?.length || 0} staff members in this department`}
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {staff?.map((member: unknown) => (
          <Card key={member.staff.id}>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-3">
                <Avatar>
                  <AvatarImage src={member.staff.profile.avatar_url} />
                  <AvatarFallback>
                    {member.staff.profile.full_name.split(' ').map((n: string) => n[0]).join('')}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <CardTitle className="text-base">{member.staff.profile.full_name}</CardTitle>
                  <p className="text-xs text-muted-foreground">{member.staff.employee_number}</p>
                </div>
                {member.is_primary && (
                  <Badge variant="secondary" className="text-xs">
                    <HowToRegIcon className="h-3 w-3 mr-1" />
                    Primary
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {member.staff.profile.email && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MailIcon className="h-4 w-4" />
                  <span className="truncate">{member.staff.profile.email}</span>
                </div>
              )}
              {member.staff.profile.phone && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <PhoneIcon className="h-4 w-4" />
                  <span>{member.staff.profile.phone}</span>
                </div>
              )}
            </CardContent>
          </Card>
        ))}

        {!staff || staff.length === 0 && (
          <Card className="col-span-full">
            <CardContent className="py-8 text-center text-muted-foreground">
              No staff members assigned to this department yet
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
