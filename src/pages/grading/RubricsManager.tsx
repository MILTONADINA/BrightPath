/**
 * Rubrics Manager
 * Manage grading rubrics for standardized scoring
 */

import GradingIcon from "@mui/icons-material/Grading";
import { ErrorState } from "@/components/shared/ErrorState";
import ChecklistIcon from "@mui/icons-material/Checklist";
import StarIcon from "@mui/icons-material/Star";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useRubrics, useDeleteRubric } from "@/hooks/useRubrics";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface GradingRubric { id: string; name: string; description?: string; max_points?: number; is_template?: boolean; is_active?: boolean; created_at: string }

export default function RubricsManager() {
  const { t } = useTranslation('pages');
  const { data: rubrics, isLoading, error: rubricsError } = useRubrics();
  const deleteRubric = useDeleteRubric();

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
  const typedRubrics = (rubrics || []) as GradingRubric[];
  const activeRubrics = typedRubrics.filter(r => r.is_active);
  const templateRubrics = typedRubrics.filter(r => r.is_template);
  const totalPoints = typedRubrics.reduce((s, r) => s + (r.max_points || 0), 0);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Rubrics" description="Manage grading rubrics" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Rubrics</CardTitle>
            <GradingIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedRubrics.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <ChecklistIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{activeRubrics.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Templates</CardTitle>
            <StarIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{templateRubrics.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Points</CardTitle>
            <GradingIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{totalPoints}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Rubrics</CardTitle><CardDescription>{typedRubrics.length} rubrics</CardDescription></CardHeader>
        <CardContent>
          {typedRubrics.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Description</TableHead><TableHead sx={{ textAlign: 'center' }}>Points</TableHead><TableHead sx={{ textAlign: 'center' }}>Template</TableHead><TableHead sx={{ textAlign: 'center' }}>Active</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedRubrics.slice(0, 15).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{r.name}</TableCell>
                    <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.description || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{r.max_points || 0}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={r.is_template ? "bg-purple-100 text-purple-800" : "bg-gray-100 text-gray-800"}>{r.is_template ? "Yes" : "No"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={r.is_active ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>{r.is_active ? "Yes" : "No"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Button size="sm" variant="outline" onClick={() => deleteRubric.mutate(r.id)} sx={{ color: 'error.main' }}>
                        <DeleteIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><GradingIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No rubrics</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
