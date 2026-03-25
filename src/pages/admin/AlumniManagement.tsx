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
import Box from "@mui/material/Box";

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
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader title="Alumni Management" description="Track and manage school alumni" />
        <Button onClick={() => setShowCreateDialog(true)} aria-label="Register new alumni">
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Add Alumni
        </Button>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Alumni</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalAlumni || typedAlumni.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Alumni</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats?.activeAlumni || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Employed</CardTitle>
            <WorkIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedAlumni.filter(a => a.current_employer).length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Contributions</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{stats?.totalContributions || 0}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Alumni Records</CardTitle><CardDescription>{typedAlumni.length} alumni registered</CardDescription></CardHeader>
        <CardContent>
          {typedAlumni.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead><TableHead>Year</TableHead><TableHead>Occupation</TableHead>
                  <TableHead>Employer</TableHead><TableHead>Location</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {typedAlumni.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{a.full_name}</TableCell>
                    <TableCell>{a.graduation_year}</TableCell>
                    <TableCell>{a.current_occupation || "-"}</TableCell>
                    <TableCell>{a.current_employer || "-"}</TableCell>
                    <TableCell>{a.location || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={a.status === "active" ? "default" : "secondary"}>{a.status}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><SchoolIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No alumni records</p></Box>
          )}
        </CardContent>
      </Card>

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Alumni</DialogTitle></DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Full Name</Label><Input value={newAlumni.full_name} onChange={(e) => setNewAlumni({ ...newAlumni, full_name: e.target.value })} /></Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Email</Label><Input type="email" value={newAlumni.email} onChange={(e) => setNewAlumni({ ...newAlumni, email: e.target.value })} /></Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Graduation Year</Label><Input type="number" value={newAlumni.graduation_year} onChange={(e) => setNewAlumni({ ...newAlumni, graduation_year: parseInt(e.target.value) || new Date().getFullYear() })} /></Box>
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)} aria-label="Cancel addition">Cancel</Button>
            <Button onClick={handleCreate} disabled={!newAlumni.full_name || createAlumni.isPending} aria-label="Confirm add alumni">
                {createAlumni.isPending ? "Adding..." : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
