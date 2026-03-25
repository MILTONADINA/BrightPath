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
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface Dormitory { id: string; name: string; dormitory_type: string; capacity: number; status: string; warden_id?: string; location?: string }
interface ExeatRequest { id: string; student_id: string; departure_date: string; expected_return_date: string; actual_return_date?: string; reason: string; status: string; students?: { first_name: string; last_name: string } }

export default function BoardingDashboard() {
  const { t } = useTranslation('pages');
  const { data: dormitories, isLoading: dormitoriesLoading, error: dormitoriesError } = useDormitories();
  const { data: exeatRequests, isLoading: exeatRequestsLoading, error: exeatRequestsError } = useExeatRequests();

  const isLoading = dormLoading || exeatLoading;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
  const typedDorms = (dormitories || []) as Dormitory[];
  const typedExeats = (exeatRequests || []) as ExeatRequest[];
  const activeDorms = typedDorms.filter(d => d.status === "active");
  const pendingExeats = typedExeats.filter(e => e.status === "pending");
  const totalCapacity = typedDorms.reduce((s, d) => s + (d.capacity || 0), 0);

  const statusColors: Record<string, string> = { pending: "bg-yellow-100 text-yellow-800", approved: "bg-green-100 text-green-800", rejected: "bg-red-100 text-red-800" };
  const typeColors: Record<string, string> = { male: "bg-blue-100 text-blue-800", female: "bg-pink-100 text-pink-800", mixed: "bg-purple-100 text-purple-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Boarding Dashboard" description="Manage dormitories and exeat requests" />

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
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={typeColors[d.dormitory_type] || ""}>{d.dormitory_type || "N/A"}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={d.status === "active" ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>{d.status}</Badge></TableCell>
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
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Departure</TableHead><TableHead>Return</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedExeats.slice(0, 15).map((e) => (
                      <TableRow key={e.id}>
                        <TableCell>{format(new Date(e.departure_date), "MMM d, yyyy")}</TableCell>
                        <TableCell>{format(new Date(e.departure_date), "MMM d")}</TableCell>
                        <TableCell>{e.expected_return_date ? format(new Date(e.expected_return_date), "MMM d") : "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[e.status] || ""}>{e.status}</Badge></TableCell>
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
