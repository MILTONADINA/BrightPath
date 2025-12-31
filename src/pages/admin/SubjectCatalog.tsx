/**
 * Subject Catalog Management Page
 * Complete implementation with dialogs for subjects and option groups
 */

import { useState, useMemo } from "react";
import AddIcon from "@mui/icons-material/Add";
import CircularProgress from "@mui/material/CircularProgress";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import LayersIcon from "@mui/icons-material/Layers";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    useSubjects,
    useCreateSubject,
    useUpdateSubject,
    useDeleteSubject,
    useOptionGroups,
    SubjectWithUI,
    CreateSubjectUIInput,
} from "@/hooks/useSubjectCatalog";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { PageHeader } from "@/components/shared/PageHeader";

const CATEGORIES = [
    { value: 'core', label: 'Core Subject' },
    { value: 'elective', label: 'Elective' },
    { value: 'co-curricular', label: 'Co-curricular' },
];

export default function SubjectCatalog() {
    // Dialog states
    const [subjectDialogOpen, setSubjectDialogOpen] = useState(false);
    const [editingSubject, setEditingSubject] = useState<SubjectWithUI | null>(null);
    const [deleteSubjectId, setDeleteSubjectId] = useState<string | null>(null);

    // Form states
    const [subjectForm, setSubjectForm] = useState<CreateSubjectUIInput>({
        subject_code: "",
        name: "",
        is_core: true,
        description: "",
    });

    // Data hooks
    const { data: subjects, isLoading: subjectsLoading } = useSubjects();
    const { data: optionGroups } = useOptionGroups();

    // Mutations
    const createSubjectMutation = useCreateSubject();
    const updateSubjectMutation = useUpdateSubject();
    const deleteSubjectMutation = useDeleteSubject();

    // Derived data
    const coreSubjects = useMemo(() => subjects?.filter((s) => s.is_core) || [], [subjects]);
    const optionalSubjects = useMemo(() => subjects?.filter((s) => !s.is_core) || [], [subjects]);

    // Handlers
    const handleOpenSubjectDialog = (subject?: SubjectWithUI) => {
        if (subject) {
            setEditingSubject(subject);
            setSubjectForm({
                subject_code: subject.subject_code || subject.code,
                name: subject.name,
                is_core: subject.is_core,
                description: subject.description || "",
            });
        } else {
            setEditingSubject(null);
            setSubjectForm({
                subject_code: "",
                name: "",
                is_core: true,
                description: "",
            });
        }
        setSubjectDialogOpen(true);
    };

    const handleSubmitSubject = async (e: React.FormEvent) => {
        e.preventDefault();

        if (editingSubject) {
            await updateSubjectMutation.mutateAsync({ id: editingSubject.id, data: subjectForm });
        } else {
            await createSubjectMutation.mutateAsync(subjectForm);
        }
        setSubjectDialogOpen(false);
    };

    const handleDeleteSubject = async () => {
        if (deleteSubjectId) {
            await deleteSubjectMutation.mutateAsync(deleteSubjectId);
            setDeleteSubjectId(null);
        }
    };

    const isSubmittingSubject = createSubjectMutation.isPending || updateSubjectMutation.isPending;

    if (subjectsLoading) {
        return <LoadingSpinner size="lg" text="Loading subjects..." />;
    }

    return (
        <div className="space-y-6">
            <PageHeader
                title="Subject Catalog"
                description="Institution-level subject definitions"
                action={
                    <Button onClick={() => handleOpenSubjectDialog()}>
                        <AddIcon className="h-4 w-4 mr-2" />
                        Add Subject
                    </Button>
                }
            />

            <Tabs defaultValue="all" className="space-y-4">
                <TabsList>
                    <TabsTrigger value="all">All Subjects ({subjects?.length || 0})</TabsTrigger>
                    <TabsTrigger value="core">Core ({coreSubjects.length})</TabsTrigger>
                    <TabsTrigger value="elective">Electives ({optionalSubjects.length})</TabsTrigger>
                    <TabsTrigger value="categories">Categories ({optionGroups?.length || 0})</TabsTrigger>
                </TabsList>

                {/* All Subjects Tab */}
                <TabsContent value="all">
                    <SubjectsTable
                        subjects={subjects || []}
                        onEdit={handleOpenSubjectDialog}
                        onDelete={(id) => setDeleteSubjectId(id)}
                    />
                </TabsContent>

                {/* Core Subjects Tab */}
                <TabsContent value="core">
                    <SubjectsTable
                        subjects={coreSubjects}
                        onEdit={handleOpenSubjectDialog}
                        onDelete={(id) => setDeleteSubjectId(id)}
                    />
                </TabsContent>

                {/* Elective Subjects Tab */}
                <TabsContent value="elective">
                    <SubjectsTable
                        subjects={optionalSubjects}
                        onEdit={handleOpenSubjectDialog}
                        onDelete={(id) => setDeleteSubjectId(id)}
                    />
                </TabsContent>

                {/* Categories Tab */}
                <TabsContent value="categories">
                    <Card>
                        <CardHeader>
                            <div>
                                <CardTitle>Subject Categories</CardTitle>
                                <CardDescription>
                                    Overview of subjects by category
                                </CardDescription>
                            </div>
                        </CardHeader>
                        <CardContent>
                            {optionGroups?.length === 0 ? (
                                <div className="text-center py-8 text-muted-foreground">
                                    <LayersIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                                    <p>No subjects created yet</p>
                                </div>
                            ) : (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Category</TableHead>
                                            <TableHead>Number of Subjects</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {optionGroups?.map((group) => (
                                            <TableRow key={group.id}>
                                                <TableCell className="font-medium capitalize">{group.category}</TableCell>
                                                <TableCell>
                                                    <Badge variant="secondary">{group.subjects_count}</Badge>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>

            {/* Add/Edit Subject Dialog */}
            <Dialog open={subjectDialogOpen} onOpenChange={setSubjectDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {editingSubject ? 'Edit Subject' : 'Add Subject'}
                        </DialogTitle>
                        <DialogDescription>
                            {editingSubject
                                ? 'Update subject details'
                                : 'Create a new subject for your institution'}
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmitSubject} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="subject_code">Subject Code *</Label>
                                <Input
                                    id="subject_code"
                                    placeholder="e.g., MATH101"
                                    value={subjectForm.subject_code}
                                    onChange={(e) => setSubjectForm({ ...subjectForm, subject_code: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="name">Subject Name *</Label>
                                <Input
                                    id="name"
                                    placeholder="e.g., Mathematics"
                                    value={subjectForm.name}
                                    onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
                                    required
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                                <Label>Core Subject</Label>
                                <p className="text-sm text-muted-foreground">
                                    Core subjects are mandatory for all students
                                </p>
                            </div>
                            <Switch
                                checked={subjectForm.is_core}
                                onCheckedChange={(checked) => setSubjectForm({ ...subjectForm, is_core: checked })}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="description">Description</Label>
                            <Textarea
                                id="description"
                                placeholder="Brief description of the subject..."
                                rows={2}
                                value={subjectForm.description}
                                onChange={(e) => setSubjectForm({ ...subjectForm, description: e.target.value })}
                            />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setSubjectDialogOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={isSubmittingSubject}>
                                {isSubmittingSubject && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
                                {editingSubject ? 'Update' : 'Create'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Delete Subject Confirmation */}
            <AlertDialog open={!!deleteSubjectId} onOpenChange={() => setDeleteSubjectId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete Subject</AlertDialogTitle>
                        <AlertDialogDescription>
                            Are you sure you want to delete this subject? This may affect courses
                            and grades that reference it.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleDeleteSubject}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                            {deleteSubjectMutation.isPending ? 'Deleting...' : 'Delete'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

// Subjects Table Component
function SubjectsTable({
    subjects,
    onEdit,
    onDelete,
}: {
    subjects: SubjectWithUI[];
    onEdit: (subject: SubjectWithUI) => void;
    onDelete: (id: string) => void;
}) {
    if (subjects.length === 0) {
        return (
            <Card>
                <CardContent className="py-12 text-center">
                    <MenuBookIcon className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                    <h3 className="text-lg font-semibold mb-2">No subjects found</h3>
                    <p className="text-muted-foreground">
                        Create subjects to define your institution's curriculum
                    </p>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardContent className="pt-6">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Code</TableHead>
                            <TableHead>Name</TableHead>
                            <TableHead>Category</TableHead>
                            <TableHead>Description</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {subjects.map((subject) => (
                            <TableRow key={subject.id}>
                                <TableCell className="font-mono text-sm">{subject.code}</TableCell>
                                <TableCell className="font-medium">{subject.name}</TableCell>
                                <TableCell>
                                    <Badge variant={subject.is_core ? 'default' : 'secondary'}>
                                        {subject.category}
                                    </Badge>
                                </TableCell>
                                <TableCell className="text-muted-foreground max-w-xs truncate">
                                    {subject.description || '-'}
                                </TableCell>
                                <TableCell className="text-right">
                                    <div className="flex justify-end gap-2">
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => onEdit(subject)}
                                        >
                                            <EditIcon className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => onDelete(subject.id)}
                                        >
                                            <DeleteIcon className="h-4 w-4 text-destructive" />
                                        </Button>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    );
}
