/**
 * Competency Units Management
 * CRUD for TVET competency-based curriculum units. Feature 62 FR-006: every
 * unit shows the exact accreditor vocabulary version it is bound to; two
 * accreditors keep two vocabularies and no universal pass label is shown.
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import { IconButton, Tooltip } from "@mui/material";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CompetencyUnitDialog } from "./CompetencyUnitDialog";
import {
  useCompetencyUnits,
  useCreateCompetencyUnit,
  useUpdateCompetencyUnit,
  useDeleteCompetencyUnit,
} from "@/hooks/useTvet";
import { usePrograms } from "@/hooks/useAcademicData";
import { useDebounce } from "@/hooks/useDebounce";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  AccreditorVocabulariesPanel, UnitVocabularyCell, useVocabularyVersions,
} from "./competency-vocabulary-binding";

import Box from "@mui/material/Box";

const EMPTY_FORM = {
  program_id: "", code: "", title: "", description: "", level: "", theory_hours: 0, practical_hours: 0,
};

export default function CompetencyUnits() {
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebounce(searchQuery.trim(), 400);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [deleteUnitId, setDeleteUnitId] = useState<string | null>(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const organizationId = useAuth().getCurrentOrganizationId();
  const vocabularies = useVocabularyVersions(organizationId);

  const { data: units, isLoading, error, } = useCompetencyUnits(
    debouncedSearch ? { search: debouncedSearch } : undefined,
  );
  const { data: programs } = usePrograms();
  const createMutation = useCreateCompetencyUnit();
  const updateMutation = useUpdateCompetencyUnit();
  const deleteMutation = useDeleteCompetencyUnit();

  const filteredUnits = units?.filter(
    (unit) =>
      unit.code?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      unit.title?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCreate = () => {
    if (!formData.program_id) {
      toast.error("Please select a program");
      return;
    }
    if (!formData.code || !formData.title) {
      toast.error("Unit code and title are required");
      return;
    }
    if (!formData.level) {
      toast.error("Please select a level");
      return;
    }

    const theory = Number(formData.theory_hours) || 0;
    const practical = Number(formData.practical_hours) || 0;

    const payload = {
      program_id: formData.program_id,
      unit_code: formData.code,
      unit_title: formData.title,
      description: formData.description || undefined,
      level: parseInt(formData.level, 10),
      theory_hours: theory,
      practical_hours: practical,
      total_hours: theory + practical,
    };

    if (editingUnitId) {
      updateMutation.mutate({ id: editingUnitId, ...payload });
    } else {
      createMutation.mutate(payload);
    }

    setIsCreateDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setEditingUnitId(null);
    setFormData(EMPTY_FORM);
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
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
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Competency Units"
        description="Manage TVET curriculum competency units"
      />

      {/* Actions Bar */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ position: 'relative', flex: 1, maxWidth: '24rem' }}>
          <SearchIcon sx={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
          <Input
            placeholder="Search units..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{ pl: 4.5 }}
          />
        </Box>
        <Button onClick={() => { resetForm(); setIsCreateDialogOpen(true); }}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Add Unit
        </Button>
      </Box>

      {/* Units Table */}
      <Card>
        <CardHeader>
          <CardTitle>Competency Units ({filteredUnits?.length || 0})</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredUnits && filteredUnits.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Level</TableHead>
                  <TableHead>Accreditor vocabulary</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Theory (hrs)</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Practical (hrs)</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Total</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUnits.map((unit) => (
                  <TableRow key={unit.id}>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{unit.code}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{unit.title}</TableCell>
                    <TableCell>
                      <Badge variant="outline">Level {unit.level || "N/A"}</Badge>
                    </TableCell>
                    <TableCell>
                      <UnitVocabularyCell
                        unit={unit}
                        versions={vocabularies.data?.items}
                        loading={vocabularies.isLoading}
                      />
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{unit.theory_hours || 0}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{unit.practical_hours || 0}</TableCell>
                    <TableCell sx={{ textAlign: 'center', fontWeight: 500 }}>
                      {(unit.theory_hours || 0) + (unit.practical_hours || 0)}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Tooltip title={`Edit ${unit.code}`}>
                        <IconButton
                          size="small"
                          sx={{ height: 32, width: 32 }}
                          aria-label={`Edit ${unit.code}`}
                          onClick={() => {
                            setEditingUnitId(unit.id);
                            setFormData({
                              program_id: unit.program_id || "",
                              code: unit.code,
                              title: unit.title,
                              description: unit.description || "",
                              level: unit.level ? String(unit.level) : "",
                              theory_hours: unit.theory_hours || 0,
                              practical_hours: unit.practical_hours || 0,
                            });
                            setIsCreateDialogOpen(true);
                          }}
                        >
                          <EditIcon sx={{ height: 16, width: 16 }} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title={`Delete ${unit.code}`}>
                        <IconButton
                          size="small"
                          sx={{ height: 32, width: 32, color: 'error.main' }}
                          onClick={() => setDeleteUnitId(unit.id)}
                          aria-label={`Delete ${unit.code}`}
                        >
                          <DeleteIcon sx={{ height: 16, width: 16 }} />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState
              icon={SearchIcon}
              title="No competency units found"
              description="Get started by creating a new competency unit."
              actionLabel="Create your first unit"
              onAction={() => { resetForm(); setIsCreateDialogOpen(true); }}
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Accreditor vocabularies</CardTitle>
        </CardHeader>
        <CardContent>
          <AccreditorVocabulariesPanel organizationId={organizationId} />
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <CompetencyUnitDialog
        open={isCreateDialogOpen}
        onOpenChange={(open) => {
          setIsCreateDialogOpen(open);
          if (!open) resetForm();
        }}
        formData={formData}
        onFormDataChange={setFormData}
        programs={programs?.map((p) => ({ id: p.id, name: p.name })) ?? []}
        onSubmit={() => handleCreate()}
        isPending={createMutation.isPending || updateMutation.isPending}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteUnitId} onOpenChange={() => setDeleteUnitId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Competency Unit?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the
              competency unit and all associated data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}
              disabled={deleteMutation.isPending}
              onClick={() => {
                if (!deleteUnitId) return;
                deleteMutation.mutate(deleteUnitId, {
                  onSettled: () => setDeleteUnitId(null),
                });
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Box>
  );
}
