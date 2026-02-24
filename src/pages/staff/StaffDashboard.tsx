/**
 * Staff Dashboard
 * Manage staff members and departments
 */

import PeopleIcon from "@mui/icons-material/People";
import { ErrorState } from "@/components/shared/ErrorState";
import BusinessIcon from "@mui/icons-material/Business";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useStaff, useDepartments, useStaffStats, useDeleteStaff } from "@/hooks/queries/useStaff";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface StaffMember { id: string; first_name?: string; last_name?: string; email?: string; phone?: string; department?: { name?: string }; hire_date?: string; employment_status?: string }
interface Department { id: string; name: string; code?: string; description?: string; head?: { first_name?: string; last_name?: string } }

export default function StaffDashboard() {
  const { t } = useTranslation('pages');
  const { data: staff, isLoading: staffLoading, error: staffError } = useStaff();
  const { data: departments, isLoading: departmentsLoading, error: departmentsError } = useDepartments();
  const { data: staffStats, isLoading: staffStatsLoading, error: statsError } = useStaffStats(); // Renamed isLoading to staffStatsLoading to avoid conflict
  const deleteStaff = useDeleteStaff();

  // Use a fallback or remove deptLoading if not available
  const isLoading = staffLoading || departmentsLoading || staffStatsLoading; // Combined all relevant loading states

  // Consolidated error handling
  const error = staffError || departmentsError || statsError;

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedStaff = (staff || []) as StaffMember[];
  const typedDepts = (departments || []) as Department[];
  const activeStaff = typedStaff.filter(s => s.employment_status === "active" || !s.employment_status);

  const statusColors: Record<string, string> = { active: "bg-green-100 text-green-800", inactive: "bg-gray-100 text-gray-800", on_leave: "bg-yellow-100 text-yellow-800", terminated: "bg-red-100 text-red-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Staff" description="Manage staff and departments" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Staff</CardTitle>
            <PeopleIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{stats?.total || typedStaff.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <PersonAddIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{stats?.active || activeStaff.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Departments</CardTitle>
            <BusinessIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedDepts.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Teachers</CardTitle>
            <PeopleIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{stats?.teachers || 0}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="staff" className="space-y-4">
        <TabsList><TabsTrigger value="staff">Staff</TabsTrigger><TabsTrigger value="departments">Departments</TabsTrigger></TabsList>

        <TabsContent value="staff">
          <Card>
            <CardHeader><CardTitle>Staff Members</CardTitle><CardDescription>{typedStaff.length} members</CardDescription></CardHeader>
            <CardContent>
              {typedStaff.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Department</TableHead><TableHead>Hire Date</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedStaff.slice(0, 15).map((s) => (
                      <TableRow key={s.id}>
                        <TableCell className="font-medium">{s.first_name} {s.last_name}</TableCell>
                        <TableCell>{s.email || "-"}</TableCell>
                        <TableCell>{s.department?.name || "-"}</TableCell>
                        <TableCell>{s.hire_date ? format(new Date(s.hire_date), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[s.employment_status || "active"] || ""}>{s.employment_status || "active"}</Badge></TableCell>
                        <TableCell className="text-center">
                          <Button size="sm" variant="outline" onClick={() => deleteStaff.mutate(s.id)} className="text-red-600">
                            <DeleteIcon className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><PeopleIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No staff</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="departments">
          <Card>
            <CardHeader><CardTitle>Departments</CardTitle><CardDescription>{typedDepts.length} departments</CardDescription></CardHeader>
            <CardContent>
              {typedDepts.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Code</TableHead><TableHead>Description</TableHead><TableHead>Head</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedDepts.slice(0, 15).map((d) => (
                      <TableRow key={d.id}>
                        <TableCell className="font-medium">{d.name}</TableCell>
                        <TableCell>{d.code || "-"}</TableCell>
                        <TableCell className="max-w-[200px] truncate">{d.description || "-"}</TableCell>
                        <TableCell>{d.head ? `${d.head.first_name} ${d.head.last_name}` : "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><BusinessIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No departments</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
