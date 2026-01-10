/**
 * Dormitory Management
 * Manage student boarding facilities
 */

import HotelIcon from "@mui/icons-material/Hotel";
import { ErrorState } from "@/components/shared/ErrorState";
import MeetingRoomIcon from "@mui/icons-material/MeetingRoom";
import PeopleIcon from "@mui/icons-material/People";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDormitories, useDormitoryRooms, useBoardingStats } from "@/hooks/useBoarding";
import { useTranslation } from "react-i18next";

interface Dormitory { id: string; name: string; dormitory_type: string; capacity: number; status: string; location?: string; }
interface Room { id: string; room_number: string; floor?: number; capacity: number; room_type?: string; dormitories?: { name: string }; }
interface BoardingStats { totalDormitories: number; totalRooms: number; totalCapacity: number; occupiedBeds: number; availableBeds: number; occupancyRate: number; pendingExeats: number; studentsOnExeat: number; }

export default function DormitoryManagement() {
  const { t } = useTranslation('pages');
  const { data: dormitories, isLoading, error: dormitoriesError } = useDormitories();
  const { data: rooms, error: roomsError } = useDormitoryRooms();
  const { data: stats, error: statsError } = useBoardingStats();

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
  const typedDorms = (dormitories || []) as unknown as Dormitory[];
  const typedRooms = (rooms || []) as unknown as Room[];
  const typedStats = (stats || { totalDormitories: 0, totalRooms: 0, totalCapacity: 0, occupiedBeds: 0, availableBeds: 0, occupancyRate: 0, pendingExeats: 0, studentsOnExeat: 0 }) as BoardingStats;

  const statusColors: Record<string, string> = { active: "bg-green-100 text-green-800", inactive: "bg-gray-100 text-gray-800", maintenance: "bg-yellow-100 text-yellow-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Dormitory Management" description="Manage student boarding facilities" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Dormitories</CardTitle>
            <HotelIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedStats.totalDormitories || typedDorms.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Rooms</CardTitle>
            <MeetingRoomIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{typedStats.totalRooms || typedRooms.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Capacity</CardTitle>
            <PeopleIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedStats.totalCapacity || typedDorms.reduce((sum, d) => sum + (d.capacity || 0), 0)}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Occupancy</CardTitle>
            <TrendingUpIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{typedStats.occupancyRate?.toFixed(0) || 0}%</div>
            <Progress value={typedStats.occupancyRate || 0} className="mt-2 h-2" />
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="dormitories" className="space-y-4">
        <TabsList><TabsTrigger value="dormitories">Dormitories</TabsTrigger><TabsTrigger value="rooms">Rooms</TabsTrigger></TabsList>

        <TabsContent value="dormitories">
          <Card>
            <CardHeader><CardTitle>Dormitories</CardTitle><CardDescription>{typedDorms.length} dormitories</CardDescription></CardHeader>
            <CardContent>
              {typedDorms.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead className="text-center">Capacity</TableHead><TableHead>Location</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedDorms.map((dorm) => (
                      <TableRow key={dorm.id}>
                        <TableCell className="font-medium">{dorm.name}</TableCell>
                        <TableCell><Badge variant="outline">{dorm.dormitory_type}</Badge></TableCell>
                        <TableCell className="text-center">{dorm.capacity}</TableCell>
                        <TableCell>{dorm.location || "-"}</TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[dorm.status] || ""}>{dorm.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><HotelIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No dormitories</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rooms">
          <Card>
            <CardHeader><CardTitle>Rooms</CardTitle><CardDescription>{typedRooms.length} rooms</CardDescription></CardHeader>
            <CardContent>
              {typedRooms.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Room #</TableHead><TableHead>Dormitory</TableHead><TableHead className="text-center">Floor</TableHead><TableHead className="text-center">Capacity</TableHead><TableHead>Type</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedRooms.map((room) => (
                      <TableRow key={room.id}>
                        <TableCell className="font-medium">{room.room_number}</TableCell>
                        <TableCell>{room.dormitories?.name || "-"}</TableCell>
                        <TableCell className="text-center">{room.floor || "-"}</TableCell>
                        <TableCell className="text-center">{room.capacity}</TableCell>
                        <TableCell><Badge variant="outline">{room.room_type || "standard"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><MeetingRoomIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No rooms</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
