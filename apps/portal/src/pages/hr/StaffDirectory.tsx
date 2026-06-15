/**
 * Staff Directory
 * Browse and manage staff members
 */

import PersonIcon from "@mui/icons-material/Person";
import { ErrorState } from "@/components/shared/ErrorState";
import SchoolIcon from "@mui/icons-material/School";
import WorkIcon from "@mui/icons-material/Work";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useStaff, useStaffStats } from "@/hooks/queries/useStaff";

import Box from "@mui/material/Box";

/**
 * Real backend `staff` row shape (GET /staff, include: { users, profiles }).
 * Name/email/phone live on the NESTED `profiles` relation (sibling of `users`);
 * the staff row itself only carries scalar HR columns. There are no flat
 * first_name/last_name/email/role/status fields — reading those crashes.
 */
interface StaffMember {
  id: string;
  staff_number?: string | null;
  employee_type?: string | null;
  designation?: string | null;
  department?: string | null;
  employment_status?: string | null;
  profiles?: { full_name?: string | null; email?: string | null; phone?: string | null } | null;
}
interface StaffStats { total: number; activeCount: number; teacherCount: number; adminCount: number; }

/** Derive up-to-2-char initials from a full name, guarding empty/missing names. */
function getInitials(name?: string | null): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "—";
  return parts.map((p) => p[0]).join("").toUpperCase().slice(0, 2);
}

export default function StaffDirectory() {
  const { data: staff, isLoading, error: staffError } = useStaff();
  const { data: stats, error: statsError } = useStaffStats();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  // Error state
  if (staffError || statsError) {
    return (
      <ErrorState
        error={staffError || statsError}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedStaff = (Array.isArray(staff) ? staff : []) as StaffMember[];
  const typedStats = (stats || { total: 0, activeCount: 0, teacherCount: 0, adminCount: 0 }) as StaffStats;
  const activeStaff = typedStaff.filter(s => s.employment_status === "active");
  const teachers = typedStaff.filter(s => s.employee_type === "teaching");

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { active: "success", inactive: "outline", on_leave: "warning", probation: "warning", terminated: "destructive" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Staff Directory" description="Browse and manage staff members" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Staff</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedStats.total || typedStaff.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <WorkIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedStats.activeCount || activeStaff.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Teachers</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedStats.teacherCount || teachers.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Departments</CardTitle>
            <WorkIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{new Set(typedStaff.map(s => s.department).filter(Boolean)).size}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Staff Members</CardTitle><CardDescription>{typedStaff.length} members</CardDescription></CardHeader>
        <CardContent>
          {typedStaff.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Type</TableHead><TableHead>Department</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedStaff.map((member) => {
                  const fullName = member.profiles?.full_name?.trim() || member.staff_number || "—";
                  return (
                  <TableRow key={member.id}>
                    <TableCell><Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}><Avatar sx={{ height: 32, width: 32 }}><AvatarFallback>{getInitials(member.profiles?.full_name)}</AvatarFallback></Avatar><Box component="span" sx={{ fontWeight: 500 }}>{fullName}</Box></Box></TableCell>
                    <TableCell>{member.profiles?.email || "—"}</TableCell>
                    <TableCell><Badge variant="outline">{member.employee_type || "—"}</Badge></TableCell>
                    <TableCell>{member.department || "—"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[member.employment_status || ""] || "outline"}>{member.employment_status || "—"}</Badge></TableCell>
                  </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><PersonIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No staff members</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
