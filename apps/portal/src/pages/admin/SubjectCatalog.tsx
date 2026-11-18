/**
 * Subject Catalog Management Page
 * Complete implementation with dialogs for subjects and option groups
 */

import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import LayersIcon from "@mui/icons-material/Layers";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
    useSubjectsPage,
    useCreateSubject,
    useUpdateSubject,
    useDeleteSubject,
    useOptionGroups,
    SubjectWithUI,
    CreateSubjectUIInput,
} from "@/hooks/useSubjectCatalog";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import Box from "@mui/material/Box";
import Pagination from "@mui/material/Pagination";
import { SubjectsTable } from "./SubjectsTable";
import { SubjectFormDialog, DeleteSubjectDialog } from "./SubjectFormDialog";

export default function SubjectCatalog() {
    const [subjectDialogOpen, setSubjectDialogOpen] = useState(false);
    const [editingSubject, setEditingSubject] = useState<SubjectWithUI | null>(null);
    const [deleteSubjectId, setDeleteSubjectId] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState('all');
    const [page, setPage] = useState(1);
    const [subjectForm, setSubjectForm] = useState<CreateSubjectUIInput>({
        subject_code: "", name: "", category: "core", description: "",
    });

    const category = activeTab === 'core' ? 'core' : activeTab === 'elective' ? 'elective' : undefined;
    const { data: subjectsPage, isLoading: subjectsLoading, error: subjectsError, refetch: refetchSubjects } = useSubjectsPage(page, category);
    const { data: optionGroups, error: optionGroupsError, refetch: refetchOptionGroups } = useOptionGroups();
    const createSubjectMutation = useCreateSubject();
    const updateSubjectMutation = useUpdateSubject();
    const deleteSubjectMutation = useDeleteSubject();

    const subjects = subjectsPage?.items ?? [];
    const totalSubjects = optionGroups?.reduce((total, group) => total + group.subjects_count, 0) ?? 0;
    const coreTotal = optionGroups?.find((group) => group.category === 'core')?.subjects_count ?? 0;
    const electiveTotal = optionGroups?.find((group) => group.category === 'elective')?.subjects_count ?? 0;

    const handleOpenSubjectDialog = (subject?: SubjectWithUI) => {
        if (subject) {
            setEditingSubject(subject);
            setSubjectForm({ subject_code: subject.subject_code || subject.code, name: subject.name, category: subject.category, description: subject.description || "" });
        } else {
            setEditingSubject(null);
            setSubjectForm({ subject_code: "", name: "", category: "core", description: "" });
        }
        setSubjectDialogOpen(true);
    };

    const handleSubmitSubject = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        if (editingSubject) {
              await updateSubjectMutation.mutateAsync({ id: editingSubject.id, data: subjectForm });
          } else {
              await createSubjectMutation.mutateAsync(subjectForm);
          }
        setSubjectDialogOpen(false);
      } catch {
        // useCreateSubject / useUpdateSubject onError already toasts the failure; keep the dialog open
      }
    };

    const handleDeleteSubject = async () => {
      try {
        if (deleteSubjectId) {
              await deleteSubjectMutation.mutateAsync(deleteSubjectId);
              setDeleteSubjectId(null);
          }
      } catch {
        // useDeleteSubject onError already toasts the failure; keep the dialog open
      }
    };

    if (subjectsLoading) {
        return <LoadingSpinner size="lg" text="Loading subjects..." />;
    }

    const readError = subjectsError ?? optionGroupsError;
    // INV-TRUTH-001: failed subject/category reads are unknown, not zero-count tabs or empty tables.
    if (readError) return <ErrorState error={readError} title="Subject catalog unavailable" retry={() => void Promise.all([refetchSubjects(), refetchOptionGroups()])} />;

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <PageHeader
                title="Subject Catalog"
                description="Institution-level subject definitions"
                actions={
                    <Button onClick={() => handleOpenSubjectDialog()}>
                        <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                        Add Subject
                    </Button>
                }
            />

            <Tabs value={activeTab} onValueChange={(value) => { setActiveTab(value); setPage(1); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <TabsList>
                    <TabsTrigger value="all">All Subjects ({totalSubjects})</TabsTrigger>
                    <TabsTrigger value="core">Core ({coreTotal})</TabsTrigger>
                    <TabsTrigger value="elective">Electives ({electiveTotal})</TabsTrigger>
                    <TabsTrigger value="categories">Categories ({optionGroups?.length || 0})</TabsTrigger>
                </TabsList>

                <TabsContent value="all">
                    <SubjectsTable subjects={subjects} onEdit={handleOpenSubjectDialog} onDelete={(id) => setDeleteSubjectId(id)} />
                </TabsContent>
                <TabsContent value="core">
                    <SubjectsTable subjects={subjects} onEdit={handleOpenSubjectDialog} onDelete={(id) => setDeleteSubjectId(id)} />
                </TabsContent>
                <TabsContent value="elective">
                    <SubjectsTable subjects={subjects} onEdit={handleOpenSubjectDialog} onDelete={(id) => setDeleteSubjectId(id)} />
                </TabsContent>
                <TabsContent value="categories">
                    <Card>
                        <CardHeader>
                            <div><CardTitle>Subject Categories</CardTitle><CardDescription>Overview of subjects by category</CardDescription></div>
                        </CardHeader>
                        <CardContent>
                            {optionGroups?.length === 0 ? (
                                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                                    <LayersIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                                    <p>No subjects created yet</p>
                                </Box>
                            ) : (
                                <Table>
                                    <TableHeader><TableRow><TableHead>Category</TableHead><TableHead>Number of Subjects</TableHead></TableRow></TableHeader>
                                    <TableBody>
                                        {optionGroups?.map((group) => (
                                            <TableRow key={group.id}>
                                                <TableCell sx={{ fontWeight: 500, textTransform: 'capitalize' }}>{group.category}</TableCell>
                                                <TableCell><Badge variant="secondary">{group.subjects_count}</Badge></TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>

            {activeTab !== 'categories' && (subjectsPage?.meta.total ?? 0) > (subjectsPage?.meta.limit ?? 50) && (
                <Pagination
                    page={page}
                    count={Math.ceil(subjectsPage!.meta.total / subjectsPage!.meta.limit)}
                    onChange={(_event, nextPage) => setPage(nextPage)}
                    sx={{ alignSelf: 'center' }}
                />
            )}

            <SubjectFormDialog
                open={subjectDialogOpen}
                onOpenChange={setSubjectDialogOpen}
                editingSubject={editingSubject}
                formData={subjectForm}
                onFormDataChange={setSubjectForm}
                onSubmit={(e) => { void handleSubmitSubject(e); /* handleSubmitSubject catches its own errors */ }}
                isSubmitting={createSubjectMutation.isPending || updateSubjectMutation.isPending}
            />

            <DeleteSubjectDialog
                open={!!deleteSubjectId}
                onOpenChange={() => setDeleteSubjectId(null)}
                onDelete={() => { void handleDeleteSubject(); /* handleDeleteSubject catches its own errors */ }}
                isPending={deleteSubjectMutation.isPending}
            />
        </Box>
    );
}
