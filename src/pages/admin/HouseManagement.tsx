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
import { useTranslation } from "react-i18next";

interface House { id: string; name: string; color?: string | null; points_total?: number; }

export default function HouseManagement() {
  const { t } = useTranslation('pages');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newHouse, setNewHouse] = useState({ name: "", color: "#3b82f6" });

  const { data: houses, isLoading, error: housesError } = useHouses();
  const { data: leaderboard, error: leaderboardError } = useHouseLeaderboard();
  const createHouse = useCreateHouse();

  const handleCreate = () => {
    createHouse.mutate(newHouse, {
      onSuccess: () => { setShowCreateDialog(false); setNewHouse({ name: "", color: "#3b82f6" }); },
    });
  };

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
  const typedHouses = (houses || []) as unknown as House[];
  const typedLeaderboard = (leaderboard || []) as unknown as House[];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader title="House Management" description="Manage school houses and house points" />
        <Button onClick={() => setShowCreateDialog(true)}><AddIcon className="h-4 w-4 mr-2" />Add House</Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Houses</CardTitle>
            <HomeIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedHouses.length}</div></CardContent>
        </Card>
        {typedLeaderboard.slice(0, 3).map((house, index) => (
          <Card key={house.id}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">#{index + 1} {house.name}</CardTitle>
              <EmojiEventsIcon className={`h-4 w-4 ${index === 0 ? "text-yellow-500" : index === 1 ? "text-gray-400" : "text-orange-400"}`} />
            </CardHeader>
            <CardContent><div className="text-2xl font-bold">{house.points_total || 0} pts</div></CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle>House Leaderboard</CardTitle><CardDescription>Current standings</CardDescription></CardHeader>
        <CardContent>
          {typedLeaderboard.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Rank</TableHead><TableHead>House</TableHead><TableHead className="text-right">Points</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedLeaderboard.map((house, index) => (
                  <TableRow key={house.id}>
                    <TableCell className="font-bold">#{index + 1}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded" style={{ backgroundColor: house.color || "#3b82f6" }} />
                        <span className="font-medium">{house.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-bold">{house.points_total || 0}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><HomeIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No houses configured</p></div>)}
        </CardContent>
      </Card>

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add House</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label>House Name</Label><Input value={newHouse.name} onChange={(e) => setNewHouse({ ...newHouse, name: e.target.value })} placeholder="e.g., Red House" /></div>
            <div className="space-y-2"><Label>Color</Label><Input type="color" value={newHouse.color} onChange={(e) => setNewHouse({ ...newHouse, color: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!newHouse.name || createHouse.isPending}>{createHouse.isPending ? "Adding..." : "Add"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
