/**
 * Rubrics Manager
 * Create and manage grading rubrics
 */

import GradeIcon from "@mui/icons-material/Grade";
import { ErrorState } from "@/components/shared/ErrorState";
import ChecklistIcon from "@mui/icons-material/Checklist";
import TemplateIcon from "@mui/icons-material/Description";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useRubrics, useUpdateRubric } from "@/hooks/useRubrics";
import { RUBRIC_ACTIVE_TOGGLE_AVAILABLE } from "@/lib/api/rubrics";

import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";

interface Rubric { id: string; name: string; description?: string; max_points: number; is_active: boolean; is_template: boolean; created_at?: string; }

export default function RubricsManager() {
  const { data: rubrics, isLoading, error, } = useRubrics();
  const updateRubric = useUpdateRubric();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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
  const typedRubrics = (rubrics || []) as Rubric[];
  const active = typedRubrics.filter(r => r.is_active);
  const templates = typedRubrics.filter(r => r.is_template);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Grading Rubrics" description="Create and manage scoring rubrics" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Rubrics</CardTitle>
            <GradeIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedRubrics.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <ChecklistIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{active.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Templates</CardTitle>
            <TemplateIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{templates.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Points</CardTitle>
            <GradeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{typedRubrics.length > 0 ? Math.round(typedRubrics.reduce((s, r) => s + r.max_points, 0) / typedRubrics.length) : 0}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Rubrics</CardTitle><CardDescription>{typedRubrics.length} rubrics</CardDescription></CardHeader>
        <CardContent>
          {typedRubrics.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Description</TableHead><TableHead sx={{ textAlign: 'center' }}>Max Points</TableHead><TableHead sx={{ textAlign: 'center' }}>Template</TableHead><TableHead sx={{ textAlign: 'center' }}>Active</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedRubrics.map((rubric) => (
                  <TableRow key={rubric.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{rubric.name}</TableCell>
                    <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary', maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{rubric.description || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center', fontWeight: 700 }}>{rubric.max_points}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{rubric.is_template ? <Badge variant="outline">Template</Badge> : "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {RUBRIC_ACTIVE_TOGGLE_AVAILABLE ? (
                        <Switch checked={rubric.is_active} onCheckedChange={(checked) => updateRubric.mutate({ id: rubric.id, is_active: checked })} />
                      ) : (
                        <Tooltip title="Activating rubrics is coming soon">
                          <Box component="span" sx={{ display: 'inline-flex' }}>
                            <Switch checked={rubric.is_active} disabled aria-label="Toggle rubric active (coming soon)" />
                          </Box>
                        </Tooltip>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><GradeIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No rubrics</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
