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

import Box from "@mui/material/Box";

interface Dormitory { id: string; name: string; dormitory_type: string; capacity: number; status: string; location?: string; }
interface Room { id: string; room_number: string; floor?: number; capacity: number; room_type?: string; dormitories?: { name: string }; }
interface BoardingStats { totalDormitories: number; totalRooms: number; totalCapacity: number; occupiedBeds: number; availableBeds: number; occupancyRate: number; pendingExeats: number; studentsOnExeat: number; }

export default function DormitoryManagement() {
  const { data: dormitories, isLoading, error: dormError, refetch: refetchDorms } = useDormitories();
  const { data: rooms, error: roomsError, refetch: refetchRooms } = useDormitoryRooms();
  const { data: stats, error: statsError, refetch: refetchStats } = useBoardingStats();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  const error = dormError || roomsError || statsError;
  // INV-TRUTH-001: failed boarding reads are unavailable, not zero rooms/capacity.
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => { void Promise.all([refetchDorms(), refetchRooms(), refetchStats()]); }}
      />
    );
  }
  const typedDorms = (dormitories || []) as unknown as Dormitory[];
  const typedRooms = (rooms || []) as unknown as Room[];
  const typedStats = (stats || { totalDormitories: 0, totalRooms: 0, totalCapacity: 0, occupiedBeds: 0, availableBeds: 0, occupancyRate: 0, pendingExeats: 0, studentsOnExeat: 0 }) as BoardingStats;

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { active: "success", inactive: "outline", maintenance: "warning" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Dormitory Management" description="Manage student boarding facilities" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Dormitories</CardTitle>
            <HotelIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedStats.totalDormitories || typedDorms.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Rooms</CardTitle>
            <MeetingRoomIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedStats.totalRooms || typedRooms.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Capacity</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedStats.totalCapacity || typedDorms.reduce((sum, d) => sum + (d.capacity || 0), 0)}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Occupancy</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{typedStats.occupancyRate?.toFixed(0) || 0}%</Box>
            <Progress value={typedStats.occupancyRate || 0} sx={{ mt: 1, height: 8 }} />
          </CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="dormitories" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="dormitories">Dormitories</TabsTrigger><TabsTrigger value="rooms">Rooms</TabsTrigger></TabsList>

        <TabsContent value="dormitories">
          <Card>
            <CardHeader><CardTitle>Dormitories</CardTitle><CardDescription>{typedDorms.length} dormitories</CardDescription></CardHeader>
            <CardContent>
              {typedDorms.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead sx={{ textAlign: 'center' }}>Capacity</TableHead><TableHead>Location</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedDorms.map((dorm) => (
                      <TableRow key={dorm.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{dorm.name}</TableCell>
                        <TableCell><Badge variant="outline">{dorm.dormitory_type}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{dorm.capacity}</TableCell>
                        <TableCell>{dorm.location || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[dorm.status] || "outline"}>{dorm.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><HotelIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No dormitories</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rooms">
          <Card>
            <CardHeader><CardTitle>Rooms</CardTitle><CardDescription>{typedRooms.length} rooms</CardDescription></CardHeader>
            <CardContent>
              {typedRooms.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Room #</TableHead><TableHead>Dormitory</TableHead><TableHead sx={{ textAlign: 'center' }}>Floor</TableHead><TableHead sx={{ textAlign: 'center' }}>Capacity</TableHead><TableHead>Type</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedRooms.map((room) => (
                      <TableRow key={room.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{room.room_number}</TableCell>
                        <TableCell>{room.dormitories?.name || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{room.floor || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{room.capacity}</TableCell>
                        <TableCell><Badge variant="outline">{room.room_type || "standard"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><MeetingRoomIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No rooms</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
