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
import { Box } from "@mui/material";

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

  const handleDelete = (id: string) => {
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

  // day_of_week is a String day-NAME ('monday'..'sunday'), NOT an integer —
  // key the badge color and label off the lowercased name (the old number-keyed
  // map never matched, so the badge rendered "Day monday" with the default color).
  const getDayColor = (day: string | null | undefined) => {
    const colors: Record<string, "default" | "destructive" | "outline" | "secondary"> = {
      monday: "default",
      tuesday: "secondary",
      wednesday: "outline",
      thursday: "secondary",
      friday: "default",
      saturday: "outline",
      sunday: "secondary",
    };
    return colors[String(day ?? "").toLowerCase()] || "default";
  };

  const getDayLabel = (day: string | null | undefined) => {
    const match = DAYS_OF_WEEK.find((d) => d.value === String(day ?? "").toLowerCase());
    return match?.label || "—";
  };

  return (
    <>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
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
              <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Add Slot
            </Button>
          </Box>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Filters */}
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger sx={{ width: '200px' }}>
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
              <SelectTrigger sx={{ width: '150px' }}>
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
          </Box>

          {/* Slots Table */}
          {isLoading ? (
            <div>Loading slots...</div>
          ) : !slots || slots.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6, borderRadius: 2, border: 2, borderStyle: 'dashed', borderColor: 'divider' }}>
              <WarningIcon sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }} />
              <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>
                No timetable slots found. Start by creating your first slot.
              </Box>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Create First Slot
              </Button>
            </Box>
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
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {slots.map((slot) => (
                  <TableRow key={slot.id}>
                    <TableCell>
                      <Badge variant={getDayColor(slot.day_of_week)}>
                        {getDayLabel(slot.day_of_week)}
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                      {slot.start_time} - {slot.end_time}
                    </TableCell>
                    <TableCell>{slot.class_sections?.name || "—"}</TableCell>
                    <TableCell>
                      {slot.subjects ? `${slot.subjects.code} - ${slot.subjects.name}` : "N/A"}
                    </TableCell>
                    <TableCell>{slot.staff?.profiles?.full_name || "No teacher"}</TableCell>
                    <TableCell>{slot.room || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(slot)}
                          aria-label="Edit slot"
                        >
                          <EditIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(slot.id)}
                          aria-label="Delete slot"
                        >
                          <DeleteIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                        </Button>
                      </Box>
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
        errorReported
      />
    </>
  );
}
