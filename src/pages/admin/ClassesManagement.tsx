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
import { useClasses, type Class, type CreateClassInput } from "@/hooks/useClasses";
import { useTranslation } from "react-i18next";

export default function ClassesManagement() {
  const { t } = useTranslation('pages');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newClass, setNewClass] = useState<CreateClassInput>({
    name: "", capacity: 30, room_number: "",
  });

  const { classes, isLoading, createClass, isCreating, error } = useClasses();

  const handleCreate = () => {
    createClass(newClass, {
      onSuccess: () => {
        setShowCreateDialog(false);
        setNewClass({ name: "", capacity: 30, room_number: "" });
      },
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader title="Classes Management" description="Manage school classes and sections" />
        <Button onClick={() => setShowCreateDialog(true)} aria-label="Create new class">
          <AddIcon className="h-4 w-4 mr-2" />Add Class
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Classes</CardTitle>
            <ClassIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{classes.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Students</CardTitle>
            <PeopleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{totalStudents}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Class Size</CardTitle>
            <PeopleIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">
              {classes.length > 0 ? Math.round(totalStudents / classes.length) : 0}
            </div>
          </CardContent>
        </Card>
      </div>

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
                  <TableHead className="text-center">Capacity</TableHead>
                  <TableHead className="text-center">Students</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {classes.map((cls: Class) => (
                  <TableRow key={cls.id}>
                    <TableCell className="font-medium">{cls.name}</TableCell>
                    <TableCell>
                      {cls.grade_levels ? (
                        <Badge variant="outline">{cls.grade_levels.name}</Badge>
                      ) : "-"}
                    </TableCell>
                    <TableCell>{cls.room_number || "-"}</TableCell>
                    <TableCell className="text-center">{cls.capacity || "-"}</TableCell>
                    <TableCell className="text-center">{cls._count?.student_enrollments || 0}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <ClassIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No classes configured</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Class</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Class Name</Label>
              <Input id="name" value={newClass.name} onChange={(e) => setNewClass({ ...newClass, name: e.target.value })} placeholder="e.g., Grade 1A" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="room">Room Number</Label>
                <Input id="room" value={newClass.room_number || ""} onChange={(e) => setNewClass({ ...newClass, room_number: e.target.value })} placeholder="e.g., R101" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="capacity">Capacity</Label>
                <Input id="capacity" type="number" value={newClass.capacity || 30} onChange={(e) => setNewClass({ ...newClass, capacity: parseInt(e.target.value) || 30 })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)} aria-label="Cancel creation">Cancel</Button>
            <Button onClick={handleCreate} disabled={!newClass.name || isCreating} aria-label="Confirm add class">
              {isCreating ? "Adding..." : "Add Class"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
