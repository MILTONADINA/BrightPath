/**
 * Alumni Management
 * Track and manage school alumni records
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import SchoolIcon from "@mui/icons-material/School";
import AddIcon from "@mui/icons-material/Add";
import WorkIcon from "@mui/icons-material/Work";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAlumni, useCreateAlumni, useAlumniStats } from "@/hooks/useAlumni";
import { useTranslation } from "react-i18next";

interface Alumni {
  id: string; full_name: string; email?: string; phone?: string;
  graduation_year: number; current_occupation?: string; current_employer?: string;
  location?: string; status: string;
}

export default function AlumniManagement() {
  const { t } = useTranslation('pages');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newAlumni, setNewAlumni] = useState({ full_name: "", email: "", graduation_year: new Date().getFullYear() });

  const { data: alumni, isLoading, error: alumniError } = useAlumni();
  const { data: stats, error: statsError } = useAlumniStats();
  const createAlumni = useCreateAlumni();

  const handleCreate = () => {
    createAlumni.mutate(newAlumni as Partial<Alumni>, {
      onSuccess: () => { setShowCreateDialog(false); setNewAlumni({ full_name: "", email: "", graduation_year: new Date().getFullYear() }); },
    });
  };

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  // Error state
  if (error || statsError) {
    return (
      <ErrorState
        error={error || statsError}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedAlumni = (alumni || []) as Alumni[];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader title="Alumni Management" description="Track and manage school alumni" />
        <Button onClick={() => setShowCreateDialog(true)} aria-label="Register new alumni">
            <AddIcon className="h-4 w-4 mr-2" />
            Add Alumni
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Alumni</CardTitle>
            <SchoolIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{stats?.totalAlumni || typedAlumni.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Alumni</CardTitle>
            <SchoolIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{stats?.activeAlumni || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Employed</CardTitle>
            <WorkIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedAlumni.filter(a => a.current_employer).length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Contributions</CardTitle>
            <SchoolIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{stats?.totalContributions || 0}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Alumni Records</CardTitle><CardDescription>{typedAlumni.length} alumni registered</CardDescription></CardHeader>
        <CardContent>
          {typedAlumni.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead><TableHead>Year</TableHead><TableHead>Occupation</TableHead>
                  <TableHead>Employer</TableHead><TableHead>Location</TableHead><TableHead className="text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {typedAlumni.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{a.full_name}</TableCell>
                    <TableCell>{a.graduation_year}</TableCell>
                    <TableCell>{a.current_occupation || "-"}</TableCell>
                    <TableCell>{a.current_employer || "-"}</TableCell>
                    <TableCell>{a.location || "-"}</TableCell>
                    <TableCell className="text-center"><Badge variant={a.status === "active" ? "default" : "secondary"}>{a.status}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground"><SchoolIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No alumni records</p></div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Alumni</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label>Full Name</Label><Input value={newAlumni.full_name} onChange={(e) => setNewAlumni({ ...newAlumni, full_name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Email</Label><Input type="email" value={newAlumni.email} onChange={(e) => setNewAlumni({ ...newAlumni, email: e.target.value })} /></div>
              <div className="space-y-2"><Label>Graduation Year</Label><Input type="number" value={newAlumni.graduation_year} onChange={(e) => setNewAlumni({ ...newAlumni, graduation_year: parseInt(e.target.value) || new Date().getFullYear() })} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)} aria-label="Cancel addition">Cancel</Button>
            <Button onClick={handleCreate} disabled={!newAlumni.full_name || createAlumni.isPending} aria-label="Confirm add alumni">
                {createAlumni.isPending ? "Adding..." : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
