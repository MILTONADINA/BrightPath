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
import { useTranslation } from "react-i18next";

const educationLevels = ["primary", "secondary", "tertiary", "tvet"];

export default function GradeLevelManagement() {
  const { t } = useTranslation('pages');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newGrade, setNewGrade] = useState<CreateGradeLevelInput>({
    name: "", code: "", level: 1, education_level: "primary",
  });

  const { gradeLevels, isLoading, createGradeLevel, isCreating, error } = useGradeLevels();

  const handleCreate = () => {
    createGradeLevel(newGrade, {
      onSuccess: () => {
        setShowCreateDialog(false);
        setNewGrade({ name: "", code: "", level: 1, education_level: "primary" });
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
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader title="Grade Levels" description="Configure grade levels for the school" />
        <Button onClick={() => setShowCreateDialog(true)}>
          <AddIcon className="h-4 w-4 mr-2" />Add Grade Level
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Levels</CardTitle>
            <SchoolIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{gradeLevels.length}</div></CardContent>
        </Card>
        {educationLevels.map((level) => (
          <Card key={level}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium capitalize">{level}</CardTitle>
              <SchoolIcon className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {gradeLevels.filter((g: GradeLevel) => g.education_level === level).length}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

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
                    <TableCell className="font-medium">{grade.name}</TableCell>
                    <TableCell>{grade.code}</TableCell>
                    <TableCell>{grade.level}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">{grade.education_level}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <SchoolIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No grade levels configured</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Grade Level</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input id="name" value={newGrade.name} onChange={(e) => setNewGrade({ ...newGrade, name: e.target.value })} placeholder="e.g., Grade 1" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="code">Code</Label>
                <Input id="code" value={newGrade.code} onChange={(e) => setNewGrade({ ...newGrade, code: e.target.value })} placeholder="e.g., G1" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="level">Level Number</Label>
                <Input id="level" type="number" value={newGrade.level} onChange={(e) => setNewGrade({ ...newGrade, level: parseInt(e.target.value) || 1 })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="education_level">Education Level</Label>
                <Select value={newGrade.education_level} onValueChange={(value) => setNewGrade({ ...newGrade, education_level: value })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {educationLevels.map((l) => (
                      <SelectItem key={l} value={l} className="capitalize">{l}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!newGrade.name || !newGrade.code || isCreating}>
              {isCreating ? "Adding..." : "Add Grade Level"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
