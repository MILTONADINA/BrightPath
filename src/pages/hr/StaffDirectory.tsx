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
import { useTranslation } from "react-i18next";

interface StaffMember { id: string; first_name: string; last_name: string; email: string; role: string; department?: string; status: string; phone?: string; }
interface StaffStats { total: number; activeCount: number; teacherCount: number; adminCount: number; }

export default function StaffDirectory() {
  const { t } = useTranslation('pages');
  const { data: staff, isLoading, error: staffError } = useStaff();
  const { data: stats, error: statsError } = useStaffStats();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
  const typedStaff = (staff || []) as unknown as StaffMember[];
  const typedStats = (stats || { total: 0, activeCount: 0, teacherCount: 0, adminCount: 0 }) as StaffStats;
  const activeStaff = typedStaff.filter(s => s.status === "active");
  const teachers = typedStaff.filter(s => s.role === "teacher");

  const statusColors: Record<string, string> = { active: "bg-green-100 text-green-800", inactive: "bg-gray-100 text-gray-800", on_leave: "bg-yellow-100 text-yellow-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Staff Directory" description="Browse and manage staff members" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Staff</CardTitle>
            <PersonIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedStats.total || typedStaff.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <WorkIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{typedStats.activeCount || activeStaff.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Teachers</CardTitle>
            <SchoolIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedStats.teacherCount || teachers.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Departments</CardTitle>
            <WorkIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{new Set(typedStaff.map(s => s.department).filter(Boolean)).size}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Staff Members</CardTitle><CardDescription>{typedStaff.length} members</CardDescription></CardHeader>
        <CardContent>
          {typedStaff.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Role</TableHead><TableHead>Department</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedStaff.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell><div className="flex items-center gap-3"><Avatar className="h-8 w-8"><AvatarFallback>{member.first_name[0]}{member.last_name[0]}</AvatarFallback></Avatar><span className="font-medium">{member.first_name} {member.last_name}</span></div></TableCell>
                    <TableCell>{member.email}</TableCell>
                    <TableCell><Badge variant="outline">{member.role}</Badge></TableCell>
                    <TableCell>{member.department || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={statusColors[member.status] || ""}>{member.status}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><PersonIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No staff members</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
