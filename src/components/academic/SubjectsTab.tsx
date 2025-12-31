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

    const getCategoryBadgeStyle = (category: SubjectCategory) => {
        switch (category) {
            case 'core':
                return 'bg-blue-100 text-blue-800';
            case 'elective':
                return 'bg-green-100 text-green-800';
            case 'co-curricular':
                return 'bg-purple-100 text-purple-800';
            default:
                return 'bg-gray-100 text-gray-800';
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
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-2">
                        <div>
                            <CardTitle className="text-2xl sm:text-xl md:text-lg">Subjects (Basic Ed)</CardTitle>
                        </div>
                        <Button onClick={handleCreate} className="w-full sm:w-auto h-12 sm:h-10 md:h-9 touch-manipulation">
                            <AddIcon className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                            Add Subject
                        </Button>
                    </div>
                </CardHeader>
                <CardContent>
                    {!subjects || subjects.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 sm:py-12 text-center px-4">
                            <MenuBookIcon className="h-16 w-16 sm:h-12 sm:w-12 text-muted-foreground mb-6 sm:mb-4" />
                            <h3 className="text-2xl sm:text-lg font-semibold mb-3 sm:mb-2">No Subjects</h3>
                            <p className="text-base sm:text-sm text-muted-foreground mb-6 sm:mb-4">
                                Create your first subject (e.g., Mathematics, English, Science)
                            </p>
                            <Button onClick={handleCreate} className="h-12 sm:h-10 md:h-9 touch-manipulation">
                                <AddIcon className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                                Add Subject
                            </Button>
                        </div>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Code</TableHead>
                                    <TableHead>Name</TableHead>
                                    <TableHead>Category</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {subjects.map((subject) => (
                                    <TableRow key={subject.id}>
                                        <TableCell className="font-medium">{subject.subject_code}</TableCell>
                                        <TableCell>{subject.name}</TableCell>
                                        <TableCell>
                                            <span className={`px-2 py-1 rounded-full text-xs ${getCategoryBadgeStyle(subject.category)}`}>
                                                {getCategoryLabel(subject.category)}
                                            </span>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex justify-end gap-2 sm:gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => handleEdit(subject)}
                                                    className="h-11 w-11 sm:h-10 sm:w-10 md:h-9 md:w-9 touch-manipulation"
                                                >
                                                    <EditIcon className="h-5 w-5 sm:h-4 sm:w-4" />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => handleDelete(subject.id)}
                                                    className="h-11 w-11 sm:h-10 sm:w-10 md:h-9 md:w-9 touch-manipulation"
                                                >
                                                    <DeleteIcon className="h-5 w-5 sm:h-4 sm:w-4" />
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
                        <div className="space-y-4 py-4">
                            <div className="space-y-2">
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
                            </div>
                            <div className="space-y-2">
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
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="description">Description</Label>
                                <Input
                                    id="description"
                                    placeholder="Optional description"
                                    value={formData.description}
                                    onChange={(e) =>
                                        setFormData({ ...formData, description: e.target.value })
                                    }
                                />
                            </div>
                            <div className="space-y-2">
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
                            </div>
                        </div>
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
