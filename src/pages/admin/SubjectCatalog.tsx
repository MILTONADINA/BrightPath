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
import Box from "@mui/material/Box";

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
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <PageHeader
                title="Subject Catalog"
                description="Institution-level subject definitions"
                action={
                    <Button onClick={() => handleOpenSubjectDialog()}>
                        <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                        Add Subject
                    </Button>
                }
            />

            <Tabs defaultValue="all" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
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
                                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                                    <LayersIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                                    <p>No subjects created yet</p>
                                </Box>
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
                                                <TableCell sx={{ fontWeight: 500, textTransform: 'capitalize' }}>{group.category}</TableCell>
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
                <DialogContent sx={{ maxWidth: { sm: 'md' } }}>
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

                    <Box component="form" onSubmit={handleSubmitSubject} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label htmlFor="subject_code">Subject Code *</Label>
                                <Input
                                    id="subject_code"
                                    placeholder="e.g., MATH101"
                                    value={subjectForm.subject_code}
                                    onChange={(e) => setSubjectForm({ ...subjectForm, subject_code: e.target.value })}
                                    required
                                />
                            </Box>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label htmlFor="name">Subject Name *</Label>
                                <Input
                                    id="name"
                                    placeholder="e.g., Mathematics"
                                    value={subjectForm.name}
                                    onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
                                    required
                                />
                            </Box>
                        </Box>

                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                                <Label>Core Subject</Label>
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                    Core subjects are mandatory for all students
                                </Box>
                            </Box>
                            <Switch
                                checked={subjectForm.is_core}
                                onCheckedChange={(checked) => setSubjectForm({ ...subjectForm, is_core: checked })}
                            />
                        </Box>

                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="description">Description</Label>
                            <Textarea
                                id="description"
                                placeholder="Brief description of the subject..."
                                rows={2}
                                value={subjectForm.description}
                                onChange={(e) => setSubjectForm({ ...subjectForm, description: e.target.value })}
                            />
                        </Box>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setSubjectDialogOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={isSubmittingSubject}>
                                {isSubmittingSubject && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
                                {editingSubject ? 'Update' : 'Create'}
                            </Button>
                        </DialogFooter>
                    </Box>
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
                            sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}
                        >
                            {deleteSubjectMutation.isPending ? 'Deleting...' : 'Delete'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Box>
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
                <CardContent sx={{ py: 6, textAlign: 'center' }}>
                    <MenuBookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, color: 'text.secondary' }} />
                    <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>No subjects found</Box>
                    <Box component="p" sx={{ color: 'text.secondary' }}>
                        Create subjects to define your institution's curriculum
                    </Box>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardContent sx={{ pt: 3 }}>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Code</TableHead>
                            <TableHead>Name</TableHead>
                            <TableHead>Category</TableHead>
                            <TableHead>Description</TableHead>
                            <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {subjects.map((subject) => (
                            <TableRow key={subject.id}>
                                <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{subject.code}</TableCell>
                                <TableCell sx={{ fontWeight: 500 }}>{subject.name}</TableCell>
                                <TableCell>
                                    <Badge variant={subject.is_core ? 'default' : 'secondary'}>
                                        {subject.category}
                                    </Badge>
                                </TableCell>
                                <TableCell sx={{ color: 'text.secondary', maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {subject.description || '-'}
                                </TableCell>
                                <TableCell sx={{ textAlign: 'right' }}>
                                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => onEdit(subject)}
                                        >
                                            <EditIcon sx={{ height: 16, width: 16 }} />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => onDelete(subject.id)}
                                        >
                                            <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                                        </Button>
                                    </Box>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    );
}
