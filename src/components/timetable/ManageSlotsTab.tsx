import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import WarningIcon from "@mui/icons-material/Warning";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTimetableSlots, useDeleteTimetableSlot, DAYS_OF_WEEK, type TimetableSlotWithDetails } from "@/hooks/useTimetable";
import { useClassSections } from "@/hooks/useAcademicData";
import { CreateSlotDialog } from "./SlotDialog";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";

export function ManageSlotsTab() {
  const [classFilter, setClassFilter] = useState<string>("");
  const [dayFilter, setDayFilter] = useState<string>("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<TimetableSlotWithDetails | null>(null);

  const { data: slots, isLoading } = useTimetableSlots(classFilter, undefined, dayFilter);
  const { data: classSections } = useClassSections();
  const deleteMutation = useDeleteTimetableSlot();

  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({
    open: false,
    id: null,
  });

  const handleDelete = async (id: string) => {
    setDeleteConfirmation({ open: true, id });
  };

  const confirmDelete = async () => {
    if (deleteConfirmation.id) {
      await deleteMutation.mutateAsync(deleteConfirmation.id);
    }
  };

  const handleEdit = (slot: TimetableSlotWithDetails) => {
    setEditingSlot(slot);
    setIsCreateDialogOpen(true);
  };

  const getDayColor = (day: number) => {
    const colors: Record<number, "default" | "destructive" | "outline" | "secondary"> = {
      1: "default",
      2: "secondary",
      3: "outline",
      4: "secondary",
      5: "default",
    };
    return colors[day] || "default";
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Manage Timetable Slots</CardTitle>
              <CardDescription>
                Create, edit, and delete timetable slots with automatic conflict detection
              </CardDescription>
            </div>
            <Button onClick={() => {
              setEditingSlot(null);
              setIsCreateDialogOpen(true);
            }}>
              <AddIcon className="mr-2 h-4 w-4" />
              Add Slot
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters */}
          <div className="flex gap-4">
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="All Classes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {classSections?.map((section) => (
                  <SelectItem key={section.id} value={section.id}>
                    {section.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={dayFilter} onValueChange={setDayFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="All Days" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Days</SelectItem>
                {DAYS_OF_WEEK.map((day) => (
                  <SelectItem key={day.value} value={day.value}>
                    {day.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Slots Table */}
          {isLoading ? (
            <div>Loading slots...</div>
          ) : !slots || slots.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed rounded-lg">
              <WarningIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground mb-4">
                No timetable slots found. Start by creating your first slot.
              </p>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <AddIcon className="mr-2 h-4 w-4" />
                Create First Slot
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Day</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Room</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {slots.map((slot) => (
                  <TableRow key={slot.id}>
                    <TableCell>
                      <Badge variant={getDayColor(slot.day_of_week)}>
                        Day {slot.day_of_week}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {slot.start_time} - {slot.end_time}
                    </TableCell>
                    <TableCell>{slot.class_sections?.name}</TableCell>
                    <TableCell>
                      {slot.courses ? `${slot.courses.code} - ${slot.courses.name}` : "N/A"}
                    </TableCell>
                    <TableCell>{slot.profiles?.full_name || "No teacher"}</TableCell>
                    <TableCell>{slot.room || "-"}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(slot)}
                          aria-label="Edit slot"
                        >
                          <EditIcon className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(slot.id)}
                          aria-label="Delete slot"
                        >
                          <DeleteIcon className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <CreateSlotDialog
        open={isCreateDialogOpen}
        onOpenChange={(open) => {
          setIsCreateDialogOpen(open);
          if (!open) setEditingSlot(null);
        }}
        slot={editingSlot || undefined}
      />

      <ConfirmationDialog
        open={deleteConfirmation.open}
        onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
        title="Delete Timetable Slot"
        description="Are you sure you want to delete this timetable slot? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={confirmDelete}
      />
    </>
  );
}
