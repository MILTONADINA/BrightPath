/**
 * Classes Management
 * Manage school classes and sections
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import ClassIcon from "@mui/icons-material/Class";
import AddIcon from "@mui/icons-material/Add";
import PeopleIcon from "@mui/icons-material/People";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useClasses, type Class, type CreateClassInput } from "@/hooks/useClasses";
import { useGradeLevels } from "@/hooks/useGradeLevels";
import { useAcademicYears } from "@/hooks/useAcademicData/academic-years";
import { useClassFormAccess } from "@/hooks/useClassFormAccess";

import Box from "@mui/material/Box";

const EMPTY_CLASS: CreateClassInput = {
  name: "", capacity: 30, room_number: "", grade_level_id: "", academic_year_id: "",
};

export default function ClassesManagement() {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newClass, setNewClass] = useState<CreateClassInput>(EMPTY_CLASS);

  const form = useClassFormAccess();
  const { classes, isLoading, createClass, isCreating, error } = useClasses(form);
  const { gradeLevels } = useGradeLevels(form);
  const { data: academicYears = [] } = useAcademicYears(form);

  const handleCreate = () => {
    // Backend CreateClassDto requires organization_id, grade_level_id and
    // academic_year_id. organization_id isn't in the JWT, so derive it from the
    // chosen grade level (each grade level belongs to one organization), falling
    // back to the academic year's school_id (same organizations table).
    const grade = gradeLevels.find((g) => g.id === newClass.grade_level_id);
    const year = academicYears.find((y) => y.id === newClass.academic_year_id);
    const organization_id = grade?.organization_id ?? year?.school_id;
    if (!newClass.grade_level_id || !newClass.academic_year_id || !organization_id) return;

    createClass(
      { ...newClass, organization_id },
      {
        onSuccess: () => {
          setShowCreateDialog(false);
          setNewClass(EMPTY_CLASS);
        },
      },
    );
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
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
  const totalStudents = classes.reduce((sum: number, c: Class) => sum + (c._count?.student_enrollments || 0), 0);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader title="Classes Management" description="Manage school classes and sections" />
        <Button onClick={() => setShowCreateDialog(true)} aria-label="Create new class">
          <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />Add Class
        </Button>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Classes</CardTitle>
            <ClassIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{classes.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Students</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{totalStudents}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Class Size</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>
              {classes.length > 0 ? Math.round(totalStudents / classes.length) : 0}
            </Box>
          </CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader>
          <CardTitle>Classes</CardTitle>
          <CardDescription>{classes.length} classes configured</CardDescription>
        </CardHeader>
        <CardContent>
          {classes.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Class Name</TableHead>
                  <TableHead>Grade Level</TableHead>
                  <TableHead>Room</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Capacity</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Students</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {classes.map((cls: Class) => (
                  <TableRow key={cls.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{cls.name}</TableCell>
                    <TableCell>
                      {cls.grade_levels ? (
                        <Badge variant="outline">{cls.grade_levels.name}</Badge>
                      ) : "-"}
                    </TableCell>
                    <TableCell>{cls.room_number || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{cls.capacity || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{cls._count?.student_enrollments || 0}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <ClassIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No classes configured</p>
            </Box>
          )}
        </CardContent>
      </Card>

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Class</DialogTitle></DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="name">Class Name</Label>
              <Input id="name" value={newClass.name} onChange={(e) => setNewClass({ ...newClass, name: e.target.value })} placeholder="e.g., Grade 1A" />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="grade_level">Grade Level</Label>
              <Select value={newClass.grade_level_id || ""} onValueChange={(v) => setNewClass({ ...newClass, grade_level_id: v })}>
                <SelectTrigger id="grade_level" aria-label="Grade level">
                  <SelectValue placeholder="Select grade level" />
                </SelectTrigger>
                <SelectContent>
                  {gradeLevels.map((g) => (
                    <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="academic_year">Academic Year</Label>
              <Select value={newClass.academic_year_id || ""} onValueChange={(v) => setNewClass({ ...newClass, academic_year_id: v })}>
                <SelectTrigger id="academic_year" aria-label="Academic year">
                  <SelectValue placeholder="Select academic year" />
                </SelectTrigger>
                <SelectContent>
                  {academicYears.map((y) => (
                    <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="room">Room Number</Label>
                <Input id="room" value={newClass.room_number || ""} onChange={(e) => setNewClass({ ...newClass, room_number: e.target.value })} placeholder="e.g., R101" />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="capacity">Capacity</Label>
                <Input id="capacity" type="number" value={newClass.capacity || 30} onChange={(e) => setNewClass({ ...newClass, capacity: parseInt(e.target.value) || 30 })} />
              </Box>
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)} aria-label="Cancel creation">Cancel</Button>
            <Button onClick={handleCreate} disabled={!newClass.name || !newClass.grade_level_id || !newClass.academic_year_id || isCreating} aria-label="Confirm add class">
              {isCreating ? "Adding..." : "Add Class"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
