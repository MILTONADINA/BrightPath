/**
 * Staff Dashboard
 * Manage staff members and departments
 */

import { useState } from "react";
import PeopleIcon from "@mui/icons-material/People";
import { ErrorState } from "@/components/shared/ErrorState";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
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
import { formatDbDate } from "@/lib/db-calendar-date";

import Box from "@mui/material/Box";

// GET /staff returns raw Prisma rows with include { users: true, profiles: true }.
// The staff model has NO flat first_name/last_name/email; the display name lives on
// the SIBLING profiles relation (staff.profiles.full_name), email on profiles.email.
interface StaffMember { id: string; staff_number?: string; profiles?: { full_name?: string; email?: string }; phone?: string; department?: { name?: string }; hire_date?: string; employment_status?: string }
// GET /departments findAll returns raw rows (no `head` relation included) — only
// head_of_department_id. d.head is therefore always undefined here (guarded → "—").
interface Department { id: string; name: string; code?: string; description?: string; head?: { profiles?: { full_name?: string } } }

export default function StaffDashboard() {
  const { data: staff, isLoading: staffLoading, error: staffError } = useStaff();
  const { data: departments, isLoading: departmentsLoading, error: departmentsError } = useDepartments();
  const { data: stats, isLoading: staffStatsLoading, error: statsError } = useStaffStats(); // Renamed isLoading to staffStatsLoading to avoid conflict
  const deleteStaff = useDeleteStaff();
  // Guard the destructive delete behind an explicit confirmation step.
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Use a fallback or remove deptLoading if not available
  const isLoading = staffLoading || departmentsLoading || staffStatsLoading; // Combined all relevant loading states

  // Consolidated error handling
  const error = staffError || departmentsError || statsError;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { active: "success", inactive: "outline", on_leave: "warning", terminated: "destructive" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Staff" description="Manage staff and departments" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Staff</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.total || typedStaff.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <PersonAddIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats?.active || activeStaff.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Departments</CardTitle>
            <BusinessIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedDepts.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Teachers</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{stats?.teachers || 0}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="staff" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="staff">Staff</TabsTrigger><TabsTrigger value="departments">Departments</TabsTrigger></TabsList>

        <TabsContent value="staff">
          <Card>
            <CardHeader><CardTitle>Staff Members</CardTitle><CardDescription>{typedStaff.length} members</CardDescription></CardHeader>
            <CardContent>
              {typedStaff.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Department</TableHead><TableHead>Hire Date</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedStaff.slice(0, 15).map((s) => (
                      <TableRow key={s.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{s.profiles?.full_name || s.staff_number || "—"}</TableCell>
                        <TableCell>{s.profiles?.email || "-"}</TableCell>
                        <TableCell>{s.department?.name || "-"}</TableCell>
                        <TableCell>{s.hire_date ? formatDbDate(s.hire_date, "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[s.employment_status || "active"] || "outline"}>{s.employment_status || "active"}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>
                          <Button size="sm" variant="outline" onClick={() => setPendingDeleteId(s.id)} sx={{ color: 'error.main' }}>
                            <DeleteIcon sx={{ height: 16, width: 16 }} />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><PeopleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No staff</p></Box>)}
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
                        <TableCell sx={{ fontWeight: 500 }}>{d.name}</TableCell>
                        <TableCell>{d.code || "-"}</TableCell>
                        <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.description || "-"}</TableCell>
                        {/* /departments findAll omits the head relation (only head_of_department_id is returned), so d.head is undefined → "-". Showing the head name needs a backend include (out of scope here). */}
                        <TableCell>{d.head?.profiles?.full_name || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><BusinessIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No departments</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={pendingDeleteId !== null}
        onOpenChange={(open) => { if (!open) setPendingDeleteId(null); }}
        title="Remove staff member?"
        description="This will permanently remove this staff member. This action cannot be undone."
        confirmText="Delete"
        variant="destructive"
        onConfirm={() => {
          if (pendingDeleteId) deleteStaff.mutate(pendingDeleteId);
          setPendingDeleteId(null);
        }}
      />
    </Box>
  );
}
