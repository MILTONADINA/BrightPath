/**
 * Subject Catalog Manager
 * Manage institution-level subject definitions
 */

import BookIcon from "@mui/icons-material/Book";
import { ErrorState } from "@/components/shared/ErrorState";
import CategoryIcon from "@mui/icons-material/Category";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSubjects, useDeleteSubject, useOptionGroups } from "@/hooks/useSubjectCatalog";
import { useTranslation } from "react-i18next";

interface Subject { id: string; code: string; name: string; description?: string; category?: string; is_active?: boolean }
interface OptionGroup { id: string; category: string; subjects_count: number }

export default function SubjectCatalogManager() {
  const { t } = useTranslation('pages');
  const { data: subjects, isLoading, error: subjectsError } = useSubjects();
  const { data: optionGroups, error: optionGroupsError } = useOptionGroups();
  const deleteSubject = useDeleteSubject();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
  const typedSubjects = (subjects || []) as Subject[];
  const typedGroups = (optionGroups || []) as OptionGroup[];
  const activeSubjects = typedSubjects.filter(s => s.is_active);
  const coreSubjects = typedSubjects.filter(s => s.category === "core");
  const electiveSubjects = typedSubjects.filter(s => s.category === "elective");

  const categoryColors: Record<string, string> = { core: "bg-blue-100 text-blue-800", elective: "bg-purple-100 text-purple-800", "co-curricular": "bg-green-100 text-green-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Subject Catalog" description="Manage institution subjects" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Subjects</CardTitle>
            <BookIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedSubjects.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{activeSubjects.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Core</CardTitle>
            <BookIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">{coreSubjects.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Electives</CardTitle>
            <CategoryIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{electiveSubjects.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Subjects</CardTitle><CardDescription>{typedSubjects.length} subjects</CardDescription></CardHeader>
        <CardContent>
          {typedSubjects.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Description</TableHead><TableHead className="text-center">Category</TableHead><TableHead className="text-center">Active</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedSubjects.slice(0, 15).map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.code}</TableCell>
                    <TableCell>{s.name}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{s.description || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={categoryColors[s.category || ""] || "bg-gray-100 text-gray-800"}>{s.category || "core"}</Badge></TableCell>
                    <TableCell className="text-center"><Badge className={s.is_active ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>{s.is_active ? "Yes" : "No"}</Badge></TableCell>
                    <TableCell className="text-center">
                      <Button size="sm" variant="outline" onClick={() => deleteSubject.mutate(s.id)} className="text-red-600">
                        <DeleteIcon className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><BookIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No subjects</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
