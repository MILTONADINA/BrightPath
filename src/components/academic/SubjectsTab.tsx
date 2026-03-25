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
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    useSubjects,
    useCreateSubject,
    useUpdateSubject,
    useDeleteSubject,
    SubjectWithUI
} from "@/hooks/useSubjectCatalog";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Box } from "@mui/material";

// Subject category options matching DB constraint
const SUBJECT_CATEGORIES = [
    { value: "core", label: "Core Subject" },
    { value: "elective", label: "Elective" },
    { value: "co-curricular", label: "Co-curricular" },
] as const;

type SubjectCategory = 'core' | 'elective' | 'co-curricular';

export function SubjectsTab() {
    const { data: subjects, isLoading } = useSubjects();
    const createMutation = useCreateSubject();
    const updateMutation = useUpdateSubject();
    const deleteMutation = useDeleteSubject();

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingSubject, setEditingSubject] = useState<SubjectWithUI | null>(null);
    const [formData, setFormData] = useState<{
        subject_code: string;
        name: string;
        description: string;
        category: SubjectCategory;
    }>({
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

        if (editingSubject) {
            await updateMutation.mutateAsync({
                id: editingSubject.id,
                data: formData,
            });
        } else {
            await createMutation.mutateAsync(formData);
        }

        setIsDialogOpen(false);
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
                                            <Box component="span" sx={{ px: 1, py: 0.5, borderRadius: '999px', fontSize: '0.75rem', ...getCategoryBadgeSx(subject.category) }}>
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
                                                >
                                                    <EditIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => handleDelete(subject.id)}
                                                    sx={{ height: { md: 36 }, width: { md: 36 } }}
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

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {editingSubject ? "Edit Subject" : "Add Subject"}
                        </DialogTitle>
                        <DialogDescription>
                            {editingSubject
                                ? "Update the subject details"
                                : "Create a new subject for the curriculum"}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleSubmit}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label htmlFor="subject_code">Subject Code *</Label>
                                <Input
                                    id="subject_code"
                                    placeholder="e.g., MAT, ENG"
                                    value={formData.subject_code}
                                    onChange={(e) =>
                                        setFormData({ ...formData, subject_code: e.target.value.toUpperCase() })
                                    }
                                    required
                                />
                            </Box>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label htmlFor="name">Subject Name *</Label>
                                <Input
                                    id="name"
                                    placeholder="e.g., Mathematics"
                                    value={formData.name}
                                    onChange={(e) =>
                                        setFormData({ ...formData, name: e.target.value })
                                    }
                                    required
                                />
                            </Box>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label htmlFor="description">Description</Label>
                                <Input
                                    id="description"
                                    placeholder="Optional description"
                                    value={formData.description}
                                    onChange={(e) =>
                                        setFormData({ ...formData, description: e.target.value })
                                    }
                                />
                            </Box>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label htmlFor="category">Category *</Label>
                                <Select
                                    value={formData.category}
                                    onValueChange={(value: SubjectCategory) =>
                                        setFormData({ ...formData, category: value })
                                    }
                                >
                                    <SelectTrigger id="category">
                                        <SelectValue placeholder="Select category" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {SUBJECT_CATEGORIES.map((cat) => (
                                            <SelectItem key={cat.value} value={cat.value}>
                                                {cat.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </Box>
                        </Box>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                                {editingSubject ? "Update" : "Create"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <ConfirmationDialog
                open={deleteConfirmation.open}
                onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
                title="Delete Subject"
                description="Are you sure you want to delete this subject? It may be assigned to classes. This action cannot be undone."
                confirmText="Delete"
                cancelText="Cancel"
                variant="destructive"
                onConfirm={confirmDelete}
            />
        </>
    );
}
