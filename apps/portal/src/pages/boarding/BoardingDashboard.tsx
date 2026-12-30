/**
 * Boarding Dashboard
 * Manage dormitories, rooms, bed allocations, and exeat requests
 */

import HotelIcon from "@mui/icons-material/Hotel";
import { ErrorState } from "@/components/shared/ErrorState";
import PersonIcon from "@mui/icons-material/Person";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import ExitToAppIcon from "@mui/icons-material/ExitToApp";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDormitories, useExeatRequests } from "@/hooks/useBoarding";
import { format } from "date-fns";
import { CustodyNavLinks } from "@/components/boarding/custody/CustodyNavLinks";

import Box from "@mui/material/Box";

// Defensive date render: backend rows may omit/null a date — never call
// new Date(undefined)/format() on a missing value (that throws "Invalid time
// value"). Render an em-dash fallback instead.
function fmtDate(value: string | undefined | null, pattern: string): string {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : format(d, pattern);
}

interface Dormitory { id: string; name: string; dormitory_type: string; capacity: number; status: string; warden_id?: string; location?: string }
// departure_date / expected_return_date are the PLANNED leave window; only the
// recorded sign_out_time / sign_in_time show a departure or return happened.
interface ExeatRequest { id: string; student_id: string; departure_date: string; expected_return_date: string; sign_out_time?: string | null; sign_in_time?: string | null; is_late_return?: boolean | null; reason: string; status: string; students?: { first_name: string; last_name: string } }

// An observed transition renders only from its recorded time, never from the plan.
function fmtObserved(value: string | null | undefined, missing: string): string {
  const shown = fmtDate(value, "MMM d, yyyy HH:mm");
  return shown === "—" ? missing : shown;
}

export default function BoardingDashboard() {
  const { data: dormitories, isLoading: dormLoading, error: dormError, refetch: refetchDorms } = useDormitories();
  const { data: exeatRequests, error: exeatError, isLoading: exeatLoading, refetch: refetchExeats } = useExeatRequests();

  const isLoading = dormLoading || exeatLoading;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  const error = dormError || exeatError;
  // INV-TRUTH-001: failed dormitory/exeat reads are unavailable, not zero facilities.
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => { void Promise.all([refetchDorms(), refetchExeats()]); }}
      />
    );
  }
  const typedDorms = (dormitories || []) as Dormitory[];
  const typedExeats = (exeatRequests || []) as ExeatRequest[];
  const activeDorms = typedDorms.filter(d => d.status === "active");
  const pendingExeats = typedExeats.filter(e => e.status === "pending");
  const totalCapacity = typedDorms.reduce((s, d) => s + (d.capacity || 0), 0);

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { pending: "warning", approved: "success", rejected: "destructive", departed: "secondary", returned: "outline" };
  const typeColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { male: "secondary", female: "secondary", mixed: "secondary" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Boarding Dashboard" description="Manage dormitories and exeat requests" />
      <CustodyNavLinks dormitories={typedDorms.map((d) => ({ id: d.id, name: d.name }))} />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Dormitories</CardTitle>
            <HotelIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedDorms.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <AssignmentTurnedInIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{activeDorms.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Capacity</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{totalCapacity}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending Exeats</CardTitle>
            <ExitToAppIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{pendingExeats.length}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="dormitories" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="dormitories">Dormitories</TabsTrigger><TabsTrigger value="exeats">Exeat Requests</TabsTrigger></TabsList>

        <TabsContent value="dormitories">
          <Card>
            <CardHeader><CardTitle>Dormitories</CardTitle><CardDescription>{typedDorms.length} dormitories</CardDescription></CardHeader>
            <CardContent>
              {typedDorms.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead sx={{ textAlign: 'center' }}>Capacity</TableHead><TableHead sx={{ textAlign: 'center' }}>Type</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedDorms.map((d) => (
                      <TableRow key={d.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{d.name}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{d.capacity || 0}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={typeColors[d.dormitory_type] ?? "outline"}>{d.dormitory_type || "N/A"}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={d.status === "active" ? "success" : "outline"}>{d.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><HotelIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No dormitories</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="exeats">
          <Card>
            <CardHeader><CardTitle>Exeat Requests</CardTitle><CardDescription>{typedExeats.length} requests</CardDescription></CardHeader>
            <CardContent>
              {typedExeats.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Planned departure</TableHead><TableHead>Planned return</TableHead><TableHead>Departed</TableHead><TableHead>Returned</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedExeats.slice(0, 15).map((e) => (
                      <TableRow key={e.id}>
                        <TableCell>{fmtDate(e.departure_date, "MMM d, yyyy")}</TableCell>
                        <TableCell>{fmtDate(e.expected_return_date, "MMM d, yyyy")}</TableCell>
                        <TableCell>{fmtObserved(e.sign_out_time, "Not departed")}</TableCell>
                        <TableCell>
                          {fmtObserved(e.sign_in_time, "Not returned")}
                          {e.sign_in_time && e.is_late_return ? <Box component="span" sx={{ display: 'block', color: 'warning.main' }}>Late return</Box> : null}
                        </TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[e.status]}>{e.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><ExitToAppIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No exeat requests</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
