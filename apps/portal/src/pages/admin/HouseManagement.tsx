/**
 * House Management
 * Manage school houses and house points
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import HomeIcon from "@mui/icons-material/Home";
import AddIcon from "@mui/icons-material/Add";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useHouses, useHouseLeaderboard, useCreateHouse } from "@/hooks/queries/useAdvancedFeatures";

import Box from "@mui/material/Box";

interface House { id: string; name: string; color?: string | null; points_total?: number; }
// Backend /activities/houses/leaderboard returns { house, totalPoints }[] — the
// computed sum lives in totalPoints, NOT the stored house.points_total (always 0).
interface LeaderboardEntry { house: House; totalPoints: number; }

export default function HouseManagement() {

  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newHouse, setNewHouse] = useState({ name: "", color: "#3b82f6" });

  const { data: houses, isLoading, error, refetch } = useHouses();
  const { data: leaderboard, isLoading: leaderboardLoading, error: leaderboardError, refetch: refetchLeaderboard } = useHouseLeaderboard();
  const createHouse = useCreateHouse();

  const handleCreate = () => {
    createHouse.mutate(newHouse, {
      onSuccess: () => { setShowCreateDialog(false); setNewHouse({ name: "", color: "#3b82f6" }); },
    });
  };

  if (isLoading || leaderboardLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  const readError = error ?? leaderboardError;
  if (readError) {
    // INV-TRUTH-001: a rejected house/leaderboard read is not an empty school or zero-point standings.
    return (
      <ErrorState
        error={readError}
        title="House data unavailable"
        message="Please try again or contact support."
        retry={() => void Promise.all([refetch(), refetchLeaderboard()])}
      />
    );
  }
  const typedHouses = (houses || []) as unknown as House[];
  const typedLeaderboard = ((leaderboard || []) as unknown as LeaderboardEntry[])
    .map((entry) => ({ ...entry.house, points_total: entry.totalPoints }));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader title="House Management" description="Manage school houses and house points" />
        <Button onClick={() => setShowCreateDialog(true)}><AddIcon sx={{ height: 16, width: 16, mr: 1 }} />Add House</Button>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Houses</CardTitle>
            <HomeIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedHouses.length}</Box></CardContent>
        </Card>
        {typedLeaderboard.slice(0, 3).map((house, index) => (
          <Card key={house.id}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>#{index + 1} {house.name}</CardTitle>
              <EmojiEventsIcon sx={{ height: 16, width: 16, color: index === 0 ? '#eab308' : index === 1 ? 'text.secondary' : '#fb923c' }} />
            </CardHeader>
            <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{house.points_total || 0} pts</Box></CardContent>
          </Card>
        ))}
      </Box>

      <Card>
        <CardHeader><CardTitle>House Leaderboard</CardTitle><CardDescription>Current standings</CardDescription></CardHeader>
        <CardContent>
          {typedLeaderboard.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Rank</TableHead><TableHead>House</TableHead><TableHead sx={{ textAlign: 'right' }}>Points</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedLeaderboard.map((house, index) => (
                  <TableRow key={house.id}>
                    <TableCell sx={{ fontWeight: 700 }}>#{index + 1}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box sx={{ width: '16px', height: '16px', borderRadius: 1, bgcolor: house.color || "#3b82f6" }} />
                        <Box component="span" sx={{ fontWeight: 500 }}>{house.name}</Box>
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right', fontWeight: 700 }}>{house.points_total || 0}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><HomeIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No houses configured</p></Box>)}
        </CardContent>
      </Card>

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add House</DialogTitle></DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>House Name</Label><Input value={newHouse.name} onChange={(e) => setNewHouse({ ...newHouse, name: e.target.value })} placeholder="e.g., Red House" /></Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Color</Label><Input type="color" value={newHouse.color} onChange={(e) => setNewHouse({ ...newHouse, color: e.target.value })} /></Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!newHouse.name || createHouse.isPending}>{createHouse.isPending ? "Adding..." : "Add"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
