/**
 * Automation Workflow Card
 * Individual workflow card with toggle, status, and actions
 */

import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
import DeleteIcon from "@mui/icons-material/Delete";
import SettingsIcon from "@mui/icons-material/Settings";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { IconButton, Tooltip } from "@mui/material";
import { formatDistanceToNow } from "date-fns";
import Box from "@mui/material/Box";
import type { AutomationWorkflow } from "@/hooks/useAutomationWorkflows";

const triggerColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
  schedule: "secondary",
  event: "secondary",
  webhook: "success",
  threshold: "warning",
};

type Workflow = Pick<AutomationWorkflow, "id" | "name" | "description" | "trigger_type" | "is_enabled" | "execution_count" | "last_executed_at">;

interface AutomationWorkflowCardProps {
  workflow: Workflow;
  onToggle: (id: string, nextEnabled: boolean) => void;
  onDelete: (id: string) => void;
  onConfigure?: (id: string) => void;
}

export function AutomationWorkflowCard({ workflow, onToggle, onDelete, onConfigure }: AutomationWorkflowCardProps) {
  return (
    <Card sx={{ position: 'relative' }}>
      <CardHeader sx={{ pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div>
            <CardTitle sx={{ fontSize: '1rem' }}>{workflow.name}</CardTitle>
            <CardDescription sx={{ mt: 0.5 }}>
              {workflow.description || "No description"}
            </CardDescription>
          </div>
          {/* INV-CONTRACT-004: the workflow endpoint has always emitted
              `is_enabled`; `is_active` is its private database column. */}
          <Switch
            checked={workflow.is_enabled}
            onCheckedChange={(nextEnabled) => onToggle(workflow.id, nextEnabled)}
            aria-label={`Toggle workflow ${workflow.name}`}
          />
        </Box>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Badge variant={triggerColors[workflow.trigger_type] || "outline"}>
            {workflow.trigger_type}
          </Badge>
          <Badge variant={workflow.is_enabled ? "default" : "secondary"}>
            {workflow.is_enabled ? (
              <><PlayArrowIcon sx={{ height: 12, width: 12, mr: 0.5 }} /> Active</>
            ) : (
              <><PauseIcon sx={{ height: 12, width: 12, mr: 0.5 }} /> Inactive</>
            )}
          </Badge>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, fontSize: '0.875rem', color: 'text.secondary' }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Executions:</span>
            <Box component="span" sx={{ fontWeight: 500 }}>{workflow.execution_count}</Box>
          </Box>
          {workflow.last_executed_at && (
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Last run:</span>
              <span>
                {formatDistanceToNow(new Date(workflow.last_executed_at), {
                  addSuffix: true,
                })}
              </span>
            </Box>
          )}
        </Box>

        <Box sx={{ display: 'flex', gap: 1, pt: 1, alignItems: 'center' }}>
          <Button variant="outline" size="sm" sx={{ flex: 1 }} onClick={() => onConfigure?.(workflow.id)} aria-label={`Configure workflow ${workflow.name}`}>
            <SettingsIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
            Configure
          </Button>
          <Tooltip title="Delete Workflow">
            <IconButton
              size="small"
              sx={{ color: 'error.main' }}
              onClick={() => onDelete(workflow.id)}
              aria-label="Delete workflow"
              color="error"
            >
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </CardContent>
    </Card>
  );
}
