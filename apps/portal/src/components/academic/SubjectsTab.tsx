import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import MenuBookIcon from "@mui/icons-material/MenuBook";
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
import {
    useSubjects,
    useCreateSubject,
    useUpdateSubject,
    useDeleteSubject,
    SubjectWithUI
} from "@/hooks/useSubjectCatalog";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Box } from "@mui/material";
import { SubjectFormDialog } from "./SubjectFormDialog";
import { ErrorState } from "@/components/shared/ErrorState";
import {
    SUBJECT_CATEGORIES,
    type SubjectCategory,
    type SubjectFormData,
} from "./SubjectFormDialog.types";

export function SubjectsTab() {
    const { data: subjects, isLoading, error, refetch } = useSubjects();
    const createMutation = useCreateSubject();
    const updateMutation = useUpdateSubject();
    const deleteMutation = useDeleteSubject();

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingSubject, setEditingSubject] = useState<SubjectWithUI | null>(null);
    const [formData, setFormData] = useState<SubjectFormData>({
        subject_code: "",
        name: "",
        description: "",
        category: "core",
    });
    const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });

    const handleCreate = () => {
        setEditingSubject(null);
        setFormData({
            subject_code: "",
            name: "",
            description: "",
            category: "core",
        });
        setIsDialogOpen(true);
    };

    const handleEdit = (subject: SubjectWithUI) => {
        setEditingSubject(subject);
        setFormData({
            subject_code: subject.subject_code,
            name: subject.name,
            description: subject.description || "",
            category: subject.category,
        });
        setIsDialogOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        if (editingSubject) {
              await updateMutation.mutateAsync({
                  id: editingSubject.id,
                  data: formData,
              });
          } else {
              await createMutation.mutateAsync(formData);
          }
        setIsDialogOpen(false);
      } catch {
        // useCreateSubject / useUpdateSubject onError already toasts the failure; keep the dialog open
      }
    };

    const handleDelete = async (id: string) => {
        setDeleteConfirmation({ open: true, id });
    };

    const confirmDelete = async () => {
        if (deleteConfirmation.id) {
            await deleteMutation.mutateAsync(deleteConfirmation.id);
            setDeleteConfirmation({ open: false, id: null });
        }
    };

    const getCategoryBadgeSx = (category: SubjectCategory) => {
        switch (category) {
            case 'core':
                return { bgcolor: 'primary.light', color: 'primary.dark' };
            case 'elective':
                return { bgcolor: 'success.light', color: 'success.dark' };
            case 'co-curricular':
                return { bgcolor: 'secondary.light', color: 'secondary.dark' };
            default:
                return { bgcolor: 'grey.100', color: 'grey.800' };
        }
    };

    const getCategoryLabel = (category: SubjectCategory) => {
        return SUBJECT_CATEGORIES.find(c => c.value === category)?.label || category;
    };

    if (isLoading) {
        return <div>Loading...</div>;
    }

    if (error || subjects === undefined) {
        return (
            <ErrorState
                error={error}
                title="Subjects unavailable"
                message={error ? undefined : "Tenant scope is unavailable, so subjects cannot be loaded."}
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
                            <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Subjects (Basic Ed)</CardTitle>
                        </div>
                        <Button onClick={handleCreate} sx={{ width: { sm: 'auto' }, height: { md: 36 } }}>
                            <AddIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
                            Add Subject
                        </Button>
                    </Box>
                </CardHeader>
                <CardContent>
                    {!subjects || subjects.length === 0 ? (
                        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: { sm: 6 }, textAlign: 'center', px: 2 }}>
                            <MenuBookIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, color: 'text.secondary', mb: { sm: 2 } }} />
                            <Box component="h3" sx={{ fontSize: { sm: '1.125rem' }, fontWeight: 600, mb: { sm: 1 } }}>No Subjects</Box>
                            <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', mb: { sm: 2 } }}>
                                Create your first subject (e.g., Mathematics, English, Science)
                            </Box>
                            <Button onClick={handleCreate} sx={{ height: { md: 36 } }}>
                                <AddIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
                                Add Subject
                            </Button>
                        </Box>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Code</TableHead>
                                    <TableHead>Name</TableHead>
                                    <TableHead>Category</TableHead>
                                    <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {subjects.map((subject) => (
                                    <TableRow key={subject.id}>
                                        <TableCell sx={{ fontWeight: 500 }}>{subject.subject_code}</TableCell>
                                        <TableCell>{subject.name}</TableCell>
                                        <TableCell>
                                            <Box component="span" sx={{ px: 1, py: 0.5, borderRadius: 999, fontSize: '0.75rem', ...getCategoryBadgeSx(subject.category) }}>
                                                {getCategoryLabel(subject.category)}
                                            </Box>
                                        </TableCell>
                                        <TableCell sx={{ textAlign: 'right' }}>
                                            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: { sm: 0.5 } }}>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => handleEdit(subject)}
                                                    sx={{ height: { md: 36 }, width: { md: 36 } }}
                                                    aria-label={`Edit ${subject.name}`}
                                                >
                                                    <EditIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => { void handleDelete(subject.id); /* handleDelete only opens the confirm dialog; the delete runs in confirmDelete, whose errors ConfirmationDialog catches and reports */ }}
                                                    sx={{ height: { md: 36 }, width: { md: 36 } }}
                                                    aria-label={`Delete ${subject.name}`}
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

            <SubjectFormDialog
                open={isDialogOpen}
                onOpenChange={setIsDialogOpen}
                editing={!!editingSubject}
                formData={formData}
                onFormDataChange={setFormData}
                onSubmit={(e) => { void handleSubmit(e); /* handleSubmit catches its own errors */ }}
                isPending={createMutation.isPending || updateMutation.isPending}
            />

            <ConfirmationDialog
                open={deleteConfirmation.open}
                onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
                title="Delete Subject"
                description="Are you sure you want to delete this subject? It may be assigned to classes. This action cannot be undone."
                confirmText="Delete"
                cancelText="Cancel"
                variant="destructive"
                onConfirm={confirmDelete}
                errorReported
            />
        </>
    );
}
