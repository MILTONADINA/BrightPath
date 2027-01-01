/**
 * Grade Level Management
 * Configure grade levels for the school
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import SchoolIcon from "@mui/icons-material/School";
import AddIcon from "@mui/icons-material/Add";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useGradeLevels, type GradeLevel, type CreateGradeLevelInput } from "@/hooks/useGradeLevels";
import { useGradeLevelSetup } from "@/hooks/useGradeLevelSetup";
import { SchoolPicker } from "@/pages/admin/grade-levels/SchoolPicker";

import Box from "@mui/material/Box";

const educationLevels = ["primary", "secondary", "tertiary", "tvet"];

export default function GradeLevelManagement() {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newGrade, setNewGrade] = useState<CreateGradeLevelInput>({
    name: "", code: "", level: 1, education_level: "primary",
  });

  const setup = useGradeLevelSetup();
  const { gradeLevels, isLoading, createGradeLevel, isCreating, error } = useGradeLevels(undefined, setup.listSchool);

  const handleCreate = () => {
    if (!setup.school) return;
    const sent = { ...newGrade };
    createGradeLevel({ ...sent, organization_id: setup.school, intent_id: setup.intentFor(sent) }, {
      onSuccess: () => {
        setup.settle(sent);
        setShowCreateDialog(false);
        setNewGrade({ name: "", code: "", level: 1, education_level: "primary" });
      },
    });
  };

  const dialog = setup.canAdd && (
    <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
      <DialogContent>
        <DialogHeader><DialogTitle>Add Grade Level</DialogTitle></DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <SchoolPicker schools={setup.schools} value={setup.school} onChange={setup.setSchool} />
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="name">Name</Label>
              <Input id="name" value={newGrade.name} onChange={(e) => setNewGrade({ ...newGrade, name: e.target.value })} placeholder="e.g., Grade 1" />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="code">Code</Label>
              <Input id="code" value={newGrade.code} onChange={(e) => setNewGrade({ ...newGrade, code: e.target.value })} placeholder="e.g., G1" />
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="level">Level Number</Label>
              <Input id="level" type="number" value={newGrade.level} onChange={(e) => setNewGrade({ ...newGrade, level: parseInt(e.target.value) || 1 })} />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="education_level">Education Level</Label>
              <Select value={newGrade.education_level} onValueChange={(value) => setNewGrade({ ...newGrade, education_level: value })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {educationLevels.map((l) => (
                    <SelectItem key={l} value={l} sx={{ textTransform: 'capitalize' }}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
          <Button onClick={handleCreate} disabled={!newGrade.name || !newGrade.code || !setup.school || isCreating}>
            {isCreating ? "Adding..." : "Add Grade Level"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  if (isLoading) {
    return (
      <>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress size={32} sx={{ color: 'primary.main' }} />
        </Box>
        {dialog}
      </>
    );
  }


  // Error state
  if (error || setup.schoolsError) {
    return (
      <ErrorState
        error={(error ?? setup.schoolsError) as Error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader title="Grade Levels" description="Configure grade levels for the school" />
        {setup.canAdd && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <SchoolPicker schools={setup.schools} value={setup.school} onChange={setup.setSchool} />
            <Button onClick={() => setShowCreateDialog(true)} disabled={!setup.school && setup.schools.length < 2}>
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />Add Grade Level
            </Button>
          </Box>
        )}
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Levels</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{gradeLevels.length}</Box></CardContent>
        </Card>
        {educationLevels.map((level) => (
          <Card key={level}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, textTransform: 'capitalize' }}>{level}</CardTitle>
              <SchoolIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {gradeLevels.filter((g: GradeLevel) => g.education_level === level).length}
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      <Card>
        <CardHeader>
          <CardTitle>Grade Levels</CardTitle>
          <CardDescription>{gradeLevels.length} levels configured</CardDescription>
        </CardHeader>
        <CardContent>
          {gradeLevels.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Level</TableHead>
                  <TableHead>Education Level</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {gradeLevels.map((grade: GradeLevel) => (
                  <TableRow key={grade.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{grade.name}</TableCell>
                    <TableCell>{grade.code}</TableCell>
                    <TableCell>{grade.level}</TableCell>
                    <TableCell>
                      <Badge variant="outline" sx={{ textTransform: 'capitalize' }}>{grade.education_level || 'Not stated'}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <SchoolIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>{setup.listSchool === null ? 'Choose a school to see its grade levels.' : 'No grade levels configured'}</p>
            </Box>
          )}
        </CardContent>
      </Card>

      {dialog}
    </Box>
  );
}
