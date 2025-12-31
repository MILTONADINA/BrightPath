import { useState } from "react";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DescriptionIcon from "@mui/icons-material/Description";
import EditIcon from "@mui/icons-material/Edit";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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
      const { data, error } = await supabase
        .from("plan_templates")
        .select(`
          id,
          name,
          status,
          pricing,
          features,
          parameters,
          version,
          created_at,
          updated_at
        `)
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) throw error;
      return data;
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
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Plan Templates</CardTitle>
              <CardDescription>Manage subscription plan templates and pricing</CardDescription>
            </div>
            <Button onClick={() => setIsBuilderOpen(true)}>
              <AutoAwesomeIcon className="mr-2 h-4 w-4" />
              Custom Plan Builder
            </Button>
          </div>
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
                  <div className="flex items-center gap-2">
                    <DescriptionIcon className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{template.name}</span>
                  </div>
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
                  <div className="text-sm text-muted-foreground">
                    {Object.keys(template.features || {}).length} features
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" aria-label={`Edit plan ${template.name}`}>
                      <EditIcon className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="sm" aria-label={`Duplicate plan ${template.name}`}>
                      <ContentCopyIcon className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="sm" aria-label={`Archive plan ${template.name}`}>
                      <Archive className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>

    {/* Custom Plan Builder Dialog */}
    <Dialog open={isBuilderOpen} onOpenChange={setIsBuilderOpen}>
      <DialogContent className="max-w-7xl max-h-[90vh] overflow-y-auto">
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
