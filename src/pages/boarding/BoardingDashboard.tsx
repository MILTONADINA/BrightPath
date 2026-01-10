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

interface Dormitory { id: string; name: string; dormitory_type: string; capacity: number; status: string; warden_id?: string; location?: string }
interface ExeatRequest { id: string; student_id: string; departure_date: string; expected_return_date: string; actual_return_date?: string; reason: string; status: string; students?: { first_name: string; last_name: string } }

export default function BoardingDashboard() {
  const { t } = useTranslation('pages');
  const { data: dormitories, isLoading: dormitoriesLoading, error: dormitoriesError } = useDormitories();
  const { data: exeatRequests, isLoading: exeatRequestsLoading, error: exeatRequestsError } = useExeatRequests();

  const isLoading = dormLoading || exeatLoading;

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
  const typedDorms = (dormitories || []) as Dormitory[];
  const typedExeats = (exeatRequests || []) as ExeatRequest[];
  const activeDorms = typedDorms.filter(d => d.status === "active");
  const pendingExeats = typedExeats.filter(e => e.status === "pending");
  const totalCapacity = typedDorms.reduce((s, d) => s + (d.capacity || 0), 0);

  const statusColors: Record<string, string> = { pending: "bg-yellow-100 text-yellow-800", approved: "bg-green-100 text-green-800", rejected: "bg-red-100 text-red-800" };
  const typeColors: Record<string, string> = { male: "bg-blue-100 text-blue-800", female: "bg-pink-100 text-pink-800", mixed: "bg-purple-100 text-purple-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Boarding Dashboard" description="Manage dormitories and exeat requests" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Dormitories</CardTitle>
            <HotelIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedDorms.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <AssignmentTurnedInIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{activeDorms.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Capacity</CardTitle>
            <PersonIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{totalCapacity}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Exeats</CardTitle>
            <ExitToAppIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{pendingExeats.length}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="dormitories" className="space-y-4">
        <TabsList><TabsTrigger value="dormitories">Dormitories</TabsTrigger><TabsTrigger value="exeats">Exeat Requests</TabsTrigger></TabsList>

        <TabsContent value="dormitories">
          <Card>
            <CardHeader><CardTitle>Dormitories</CardTitle><CardDescription>{typedDorms.length} dormitories</CardDescription></CardHeader>
            <CardContent>
              {typedDorms.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead className="text-center">Capacity</TableHead><TableHead className="text-center">Type</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedDorms.map((d) => (
                      <TableRow key={d.id}>
                        <TableCell className="font-medium">{d.name}</TableCell>
                        <TableCell className="text-center">{d.capacity || 0}</TableCell>
                        <TableCell className="text-center"><Badge className={typeColors[d.dormitory_type] || ""}>{d.dormitory_type || "N/A"}</Badge></TableCell>
                        <TableCell className="text-center"><Badge className={d.status === "active" ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>{d.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><HotelIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No dormitories</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="exeats">
          <Card>
            <CardHeader><CardTitle>Exeat Requests</CardTitle><CardDescription>{typedExeats.length} requests</CardDescription></CardHeader>
            <CardContent>
              {typedExeats.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Departure</TableHead><TableHead>Return</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedExeats.slice(0, 15).map((e) => (
                      <TableRow key={e.id}>
                        <TableCell>{format(new Date(e.departure_date), "MMM d, yyyy")}</TableCell>
                        <TableCell>{format(new Date(e.departure_date), "MMM d")}</TableCell>
                        <TableCell>{e.expected_return_date ? format(new Date(e.expected_return_date), "MMM d") : "-"}</TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[e.status] || ""}>{e.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><ExitToAppIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No exeat requests</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
