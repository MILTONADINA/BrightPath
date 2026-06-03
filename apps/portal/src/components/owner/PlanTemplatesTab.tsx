import { useState } from "react";
import ArchiveIcon from "@mui/icons-material/Archive";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DescriptionIcon from "@mui/icons-material/Description";
import EditIcon from "@mui/icons-material/Edit";
import { useQuery } from "@tanstack/react-query";
import { fetchPlanTemplates } from "@/lib/api/owner";
import { Box } from "@mui/material";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { CustomPlanBuilder } from "./CustomPlanBuilder";

export function PlanTemplatesTab() {
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const { data: templates, isLoading } = useQuery({
    queryKey: ["plan-templates"],
    queryFn: async () => {
      return await fetchPlanTemplates();
    },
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
                  {typeof template.pricing === 'object' && template.pricing !== null && 'base_monthly' in template.pricing && template.pricing.base_monthly
                    ? `KES ${Number(template.pricing.base_monthly).toLocaleString()}`
                    : "Free"}
                </TableCell>
                <TableCell>
                  <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {Object.keys(template.features || {}).length} features
                  </Box>
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Button variant="ghost" size="sm" aria-label={`Edit plan ${template.name}`}>
                      <EditIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="sm" aria-label={`Duplicate plan ${template.name}`}>
                      <ContentCopyIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="sm" aria-label={`Archive plan ${template.name}`}>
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
    </>
  );
}
