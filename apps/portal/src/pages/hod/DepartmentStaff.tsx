/**
 * Department Staff View (HOD-scoped)
 * View staff members assigned to the HOD's department
 */

import { useHODDepartment } from "@/hooks/useHODDepartment";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import MailIcon from "@mui/icons-material/Mail";
import PhoneIcon from "@mui/icons-material/Phone";
import { useQuery } from "@tanstack/react-query";
import { fetchDepartmentStaff } from "@/lib/api/hod";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import Box from "@mui/material/Box";

interface StaffProfile {
  avatar_url?: string | null;
  full_name?: string | null;
  email?: string | null;
  phone?: string | null;
}

interface StaffRecord {
  id: string;
  employee_number?: string | null;
  profile: StaffProfile;
}

interface DepartmentStaffMember {
  staff: StaffRecord;
  is_primary?: boolean;
}

export default function DepartmentStaff() {
  const {
    data: department,
    isLoading: deptLoading,
    error: deptError,
    refetch: refetchDepartment,
  } = useHODDepartment();

  const {
    data: staff,
    isLoading: staffLoading,
    error: staffError,
    refetch: refetchStaff,
  } = useQuery({
    queryKey: ["department-staff", department?.id],
    queryFn: async (): Promise<DepartmentStaffMember[]> => {
      if (!department?.id) return [];
      // Backend serves GET /hod/department/:id/staff (flat staff rows). There is
      // no /staff/members route — adapt the flat rows into the card shape here.
      const rows = await fetchDepartmentStaff(department.id);
      return rows.map((r) => ({
        is_primary: false,
        staff: {
          id: r.id,
          employee_number:
            (r as { staff_number?: string | null }).staff_number ?? null,
          profile: {
            full_name: r.profiles?.full_name ?? null,
            email: r.profiles?.email ?? null,
          },
        },
      }));
    },
    enabled: !!department?.id,
  });

  if (deptLoading || staffLoading) {
    return <LoadingSpinner size="lg" text="Loading staff..." />;
  }

  if (staffError) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="Department Staff" />
        <ErrorState error={staffError} retry={() => { void refetchStaff(); }} />
      </Box>
    );
  }

  // INV-TRUTH-001 / INV-VERIFY-013: the department query rejects on 5xx/403/expired
  // session (staffApi.fetchUserHODDepartment no longer swallows into null), and this
  // page rendered that rejection as the bare "No department assigned" alert below.
  // An outage must be structurally distinct from a genuine 200+null (which the
  // backend really does return for an unassigned caller) and must offer a retry.
  if (deptError) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="Department Staff" />
        <ErrorState error={deptError} retry={() => { void refetchDepartment(); }} />
      </Box>
    );
  }

  if (!department) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="Department Staff" />
        <Alert>
          <AlertDescription>No department assigned</AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title={`${department.name} Staff`}
        description={`${staff?.length || 0} staff members in this department`}
      />

      <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {staff?.map((member: DepartmentStaffMember) => (
          <Card key={member.staff.id}>
            <CardHeader sx={{ pb: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Avatar>
                  <AvatarImage src={member.staff.profile.avatar_url ?? undefined} />
                  <AvatarFallback>
                    {member.staff.profile.full_name?.split(' ').map((n: string) => n[0]).join('') ?? '?'}
                  </AvatarFallback>
                </Avatar>
                <Box sx={{ flex: 1 }}>
                  <CardTitle sx={{ fontSize: '1rem' }}>{member.staff.profile.full_name ?? 'Unknown'}</CardTitle>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{member.staff.employee_number ?? '-'}</Box>
                </Box>
                {member.is_primary && (
                  <Badge variant="secondary" sx={{ fontSize: '0.75rem' }}>
                    <HowToRegIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                    Primary
                  </Badge>
                )}
              </Box>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
              {member.staff.profile.email && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
                  <MailIcon sx={{ height: 16, width: 16 }} />
                  <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{member.staff.profile.email}</Box>
                </Box>
              )}
              {member.staff.profile.phone && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
                  <PhoneIcon sx={{ height: 16, width: 16 }} />
                  <span>{member.staff.profile.phone}</span>
                </Box>
              )}
            </CardContent>
          </Card>
        ))}

        {(!staff || staff.length === 0) && (
          <Card sx={{ gridColumn: '1 / -1' }}>
            <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
              No staff members assigned to this department yet
            </CardContent>
          </Card>
        )}
      </Box>
    </Box>
  );
}
