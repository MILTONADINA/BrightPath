import { useState } from "react";
import ArchiveIcon from "@mui/icons-material/Archive";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DescriptionIcon from "@mui/icons-material/Description";
import EditIcon from "@mui/icons-material/Edit";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  archivePlanTemplate,
  duplicatePlanTemplate,
  fetchPlanTemplates,
  updatePlanTemplate,
  type PlanTemplateRow,
  type UpdatePlanTemplateInput,
} from "@/lib/api/owner";
import { Box } from "@mui/material";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/useToast";
import { CustomPlanBuilder } from "./CustomPlanBuilder";
import { PlanTemplateEditDialog } from "./PlanTemplateEditDialog";
import { formatCurrency } from "@/lib/utils";
import { ErrorState } from "@/components/shared/ErrorState";
import { compareExactMoney, normalizeExactMoney } from '@/lib/exact-money';

const ISO_CURRENCY = /^[A-Z]{3}$/;

function monthlyPriceLabel({ pricing, currency: column }: Pick<PlanTemplateRow, "pricing" | "currency">): string {
  const amount = normalizeExactMoney(pricing.base_monthly);
  if (amount === null) return "Price unavailable";
  if (compareExactMoney(amount, '0.00') === 0) return "Free";
  // The column is derived from the chosen features; older rows have only the text.
  const stored = column ?? pricing.currency;
  const currency = typeof stored === "string" ? stored.trim().toUpperCase() : "";
  return ISO_CURRENCY.test(currency)
    ? formatCurrency(amount, currency)
    : "Currency unavailable";
}

export function PlanTemplatesTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<PlanTemplateRow | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<PlanTemplateRow | null>(null);
  const templatesQuery = useQuery({
    queryKey: ["plan-templates"],
    queryFn: async () => {
      return await fetchPlanTemplates();
    },
  });
  const { data: templates, isLoading, error } = templatesQuery;

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["plan-templates"] });

  const onError = (action: string) => (error: unknown) =>
    toast({
      title: `Failed to ${action} plan template`,
      description: error instanceof Error ? error.message : "Please try again.",
      variant: "destructive",
    });

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdatePlanTemplateInput }) =>
      updatePlanTemplate(id, input),
    onSuccess: () => {
      setEditTarget(null);
      toast({ title: "Plan template updated" });
      return invalidate();
    },
    onError: onError("update"),
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => duplicatePlanTemplate(id),
    onSuccess: () => {
      toast({ title: "Plan template duplicated", description: "A draft copy was created." });
      return invalidate();
    },
    onError: onError("duplicate"),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => archivePlanTemplate(id),
    onSuccess: () => {
      setArchiveTarget(null);
      toast({ title: "Plan template archived" });
      return invalidate();
    },
    onError: onError("archive"),
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "outline"> = {
      active: "default",
      draft: "secondary",
      archived: "outline",
    };
    return <Badge variant={variants[status] || "outline"}>{status}</Badge>;
  };

  if (isLoading) {
    return <div>Loading plan templates...</div>;
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Plan templates could not be loaded"
        message="No plans or pricing actions are shown until the catalogue reloads."
        retry={() => { void templatesQuery.refetch(); }}
      />
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <CardTitle>Plan Templates</CardTitle>
              <CardDescription>Manage subscription plan templates and pricing</CardDescription>
            </Box>
            <Button onClick={() => setIsBuilderOpen(true)}>
              <AutoAwesomeIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Custom Plan Builder
            </Button>
          </Box>
        </CardHeader>

      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Plan Name</TableHead>
              <TableHead>Version</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Base Price (Monthly)</TableHead>
              <TableHead>Features</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {templates?.map((template) => (
              <TableRow key={template.id}>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    <Box component="span" sx={{ fontWeight: 500 }}>{template.name}</Box>
                  </Box>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">v{template.version}</Badge>
                </TableCell>
                <TableCell>{getStatusBadge(template.status)}</TableCell>
                <TableCell>
                  {monthlyPriceLabel(template)}
                </TableCell>
                <TableCell>
                  <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {Object.keys(template.features || {}).length} features
                  </Box>
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Edit plan ${template.name}`}
                      onClick={() => setEditTarget(template)}
                    >
                      <EditIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Duplicate plan ${template.name}`}
                      disabled={duplicateMutation.isPending}
                      onClick={() => duplicateMutation.mutate(template.id)}
                    >
                      <ContentCopyIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Archive plan ${template.name}`}
                      disabled={template.status === "archived"}
                      onClick={() => setArchiveTarget(template)}
                    >
                      <ArchiveIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                    </Button>
                  </Box>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>

    {/* Custom Plan Builder Dialog */}
    <Dialog open={isBuilderOpen} onOpenChange={setIsBuilderOpen}>
      <DialogContent sx={{ maxWidth: '7xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Custom Plan Builder</DialogTitle>
          <DialogDescription>
            Create a fully custom plan by selecting features, parameters, and add-ons
          </DialogDescription>
        </DialogHeader>
        <CustomPlanBuilder />
      </DialogContent>
    </Dialog>

    <PlanTemplateEditDialog
      template={editTarget}
      open={editTarget !== null}
      onOpenChange={(open) => { if (!open) setEditTarget(null); }}
      onSave={(id, input) => updateMutation.mutate({ id, input })}
      isSaving={updateMutation.isPending}
    />

    <ConfirmationDialog
      open={archiveTarget !== null}
      onOpenChange={(open) => { if (!open) setArchiveTarget(null); }}
      title="Archive plan template"
      description={
        archiveTarget
          ? `Archive "${archiveTarget.name}"? It will no longer be offered to new tenants.`
          : undefined
      }
      confirmText="Archive"
      variant="destructive"
      onConfirm={() => { if (archiveTarget) archiveMutation.mutate(archiveTarget.id); }}
    />
    </>
  );
}
