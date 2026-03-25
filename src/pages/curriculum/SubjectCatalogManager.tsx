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
import Box from "@mui/material/Box";

interface Subject { id: string; code: string; name: string; description?: string; category?: string; is_active?: boolean }
interface OptionGroup { id: string; category: string; subjects_count: number }

export default function SubjectCatalogManager() {
  const { t } = useTranslation('pages');
  const { data: subjects, isLoading, error: subjectsError } = useSubjects();
  const { data: optionGroups, error: optionGroupsError } = useOptionGroups();
  const deleteSubject = useDeleteSubject();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Subject Catalog" description="Manage institution subjects" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Subjects</CardTitle>
            <BookIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedSubjects.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{activeSubjects.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Core</CardTitle>
            <BookIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{coreSubjects.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Electives</CardTitle>
            <CategoryIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{electiveSubjects.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Subjects</CardTitle><CardDescription>{typedSubjects.length} subjects</CardDescription></CardHeader>
        <CardContent>
          {typedSubjects.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Description</TableHead><TableHead sx={{ textAlign: 'center' }}>Category</TableHead><TableHead sx={{ textAlign: 'center' }}>Active</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedSubjects.slice(0, 15).map((s) => (
                  <TableRow key={s.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{s.code}</TableCell>
                    <TableCell>{s.name}</TableCell>
                    <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.description || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={categoryColors[s.category || ""] || "bg-gray-100 text-gray-800"}>{s.category || "core"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={s.is_active ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>{s.is_active ? "Yes" : "No"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Button size="sm" variant="outline" onClick={() => deleteSubject.mutate(s.id)} sx={{ color: 'error.main' }}>
                        <DeleteIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><BookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No subjects</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
