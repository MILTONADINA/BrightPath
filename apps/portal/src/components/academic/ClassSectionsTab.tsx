import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import PeopleIcon from "@mui/icons-material/People";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useClasses } from "@/hooks/useClasses";
import { useAcademicYears } from "@/hooks/useAcademicData";
import { useGradeLevels } from "@/hooks/useGradeLevels";
import { useStaff } from "@/hooks/queries/useStaff";

import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";
import type { Class } from "@/hooks/useClasses";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Box } from "@mui/material";
import { ClassSectionsDialog } from "./ClassSectionsDialog";
import { ErrorState } from "@/components/shared/ErrorState";

export function ClassSectionsTab() {
  // Use new hook
  const { classes, isLoading, error, refetch, createClass, updateClass, deleteClass, isCreating, isUpdating } = useClasses();

  // Auxiliary data
  const { data: academicYears } = useAcademicYears();
  const { gradeLevels } = useGradeLevels();
  const { data: staff } = useStaff();

  const staffOptions = staff?.map((teacher) => {
    const profileName = teacher.profiles?.full_name?.trim();
    const userName = [teacher.users?.first_name, teacher.users?.last_name]
      .filter((name): name is string => Boolean(name))
      .join(" ")
      .trim();

    return {
      id: teacher.id,
      users: {
        profiles: {
          full_name: profileName || userName || teacher.users?.email || teacher.staff_number,
        },
      },
    };
  });

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<Class | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });
  const [formData, setFormData] = useState({
    name: "",
    capacity: 40,
    academic_year_id: "",
    grade_level_id: "", // Helper to select grade level
    room_number: "",
    class_teacher_id: "",
  });

  const handleCreate = () => {
    setEditingClass(null);
    setFormData({
      name: "",
      capacity: 40,
      academic_year_id: "",
      grade_level_id: "",
      room_number: "",
      class_teacher_id: "",
    });
    setIsDialogOpen(true);
  };

  const handleEdit = (cls: Class) => {
    setEditingClass(cls);
    setFormData({
      name: cls.name,
      capacity: cls.capacity || 40,
      academic_year_id: cls.academic_year_id || "",
      grade_level_id: cls.grade_level_id || "",
      room_number: cls.room_number || "",
      class_teacher_id: cls.class_teacher_id || "",
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (editingClass) {
        // PATCH path — partial update, organization_id not required.
        await updateClass({
          id: editingClass.id,
          data: {
            name: formData.name,
            capacity: formData.capacity,
            academic_year_id: formData.academic_year_id || undefined,
            grade_level_id: formData.grade_level_id || undefined,
            room_number: formData.room_number || undefined,
            class_teacher_id: formData.class_teacher_id || undefined,
          },
        });
      } else {
        // CREATE path — backend CreateClassDto requires organization_id (it is
        // NOT in the JWT). Derive it from the chosen grade level, falling back
        // to the academic year's school_id (same organizations table).
        const grade = gradeLevels.find((g) => g.id === formData.grade_level_id);
        const year = academicYears?.find((y) => y.id === formData.academic_year_id);
        const organization_id = grade?.organization_id ?? year?.school_id;

        if (!formData.grade_level_id || !formData.academic_year_id || !organization_id) {
          toast.error("Please select a grade level and academic year before saving.");
          return;
        }

        await createClass({
          name: formData.name,
          capacity: formData.capacity,
          academic_year_id: formData.academic_year_id,
          grade_level_id: formData.grade_level_id,
          room_number: formData.room_number || undefined,
          class_teacher_id: formData.class_teacher_id || undefined,
          organization_id,
        });
      }
      setIsDialogOpen(false);
    } catch (error) {
      prodConsole.error("Failed to save class", error);
    }
  };

  const handleDelete = async (id: string) => {
    setDeleteConfirmation({ open: true, id });
  };

  const confirmDelete = async () => {
    if (deleteConfirmation.id) {
      await deleteClass(deleteConfirmation.id);
      setDeleteConfirmation({ open: false, id: null });
    }
  };

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Classes unavailable"
        retry={() => void refetch()}
      />
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: { sm: 1 } }}>
            <div>
              <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Class Sections</CardTitle>
            </div>
            <Button onClick={handleCreate} sx={{ width: { sm: 'auto' }, height: { md: 36 } }}>
              <AddIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
              Add Class
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          {!classes || classes.length === 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: { sm: 6 }, textAlign: 'center', px: 2 }}>
              <PeopleIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, color: 'text.secondary', mb: { sm: 2 } }} />
              <Box component="h3" sx={{ fontSize: { sm: '1.125rem' }, fontWeight: 600, mb: { sm: 1 } }}>No Classes</Box>
              <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', mb: { sm: 2 } }}>
                Create your first class (e.g., Form 1 East, Grade 8A)
              </Box>
              <Button onClick={handleCreate} sx={{ height: { md: 36 } }}>
                <AddIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
                Add Class
              </Button>
            </Box>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Grade Level</TableHead>
                  <TableHead>Capacity</TableHead>
                  <TableHead>Students</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {classes.map((cls: Class) => (
                  <TableRow key={cls.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{cls.name}</TableCell>
                    <TableCell>{cls.grade_levels?.name || "N/A"}</TableCell>
                    <TableCell>{cls.capacity || "N/A"}</TableCell>
                    <TableCell>{cls._count?.student_enrollments ?? "—"}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: { sm: 0.5 } }}>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(cls)}
                          sx={{ height: { md: 36 }, width: { md: 36 } }}
                          aria-label={`Edit ${cls.name}`}
                        >
                          <EditIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => { void handleDelete(cls.id); /* handleDelete only opens the confirm dialog; the delete runs in confirmDelete, whose errors ConfirmationDialog catches and reports */ }}
                          sx={{ height: { md: 36 }, width: { md: 36 } }}
                          aria-label={`Delete ${cls.name}`}
                        >
                          <DeleteIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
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

      {/* Create/Edit Dialog */}
      <ClassSectionsDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        editingClass={editingClass}
        formData={formData}
        setFormData={setFormData}
        gradeLevels={gradeLevels}
        staff={staffOptions}
        academicYears={academicYears}
        isCreating={isCreating}
        isUpdating={isUpdating}
        onSubmit={(e) => { void handleSubmit(e); /* handleSubmit catches its own errors */ }}
      />

      <ConfirmationDialog
        open={deleteConfirmation.open}
        onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
        title="Delete Class"
        description="Are you sure you want to delete this class? This will affect student enrollments. This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={confirmDelete}
      />
    </>
  );
}
