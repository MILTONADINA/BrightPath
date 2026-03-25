import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AddIcon from "@mui/icons-material/Add";
import BoltIcon from "@mui/icons-material/Bolt";
import DeleteIcon from "@mui/icons-material/Delete";
import SettingsIcon from "@mui/icons-material/Settings";
import Box from "@mui/material/Box";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAutomationWorkflows } from "@/hooks/useAutomationWorkflows";
import { formatDistanceToNow } from "date-fns";

export function AutomationWorkflowsTab() {
  const { workflows, isLoading, toggleWorkflow } = useAutomationWorkflows();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <CardTitle>Automation Workflows</CardTitle>
              <CardDescription>
                Set up automated actions based on triggers
              </CardDescription>
            </Box>
            <Button>
              <AddIcon sx={{ height: '1rem', width: '1rem', mr: 1 }} />
              Create Workflow
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box>Loading workflows...</Box>
          ) : workflows && workflows.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {workflows.map((workflow) => (
                <Box key={workflow.id} sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box sx={{ display: 'flex', gap: 1.5, flex: 1 }}>
                    <BoltIcon sx={{ height: '1.25rem', width: '1.25rem', color: 'text.secondary', mt: 0.5 }} />
                    <Box sx={{ flex: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                        <Box component="p" sx={{ fontWeight: 500 }}>{workflow.name}</Box>
                        {workflow.is_active ? (
                          <Badge variant="secondary">Active</Badge>
                        ) : (
                          <Badge variant="outline">Inactive</Badge>
                        )}
                      </Box>
                      {workflow.description && (
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                          {workflow.description}
                        </Box>
                      )}
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, fontSize: '0.75rem', color: 'text.secondary' }}>
                        <span>Trigger: {workflow.trigger_type}</span>
                        <span>•</span>
                        <span>Executed {workflow.execution_count} times</span>
                        {workflow.last_executed_at && (
                          <>
                            <span>•</span>
                            <span>
                              Last run {formatDistanceToNow(new Date(workflow.last_executed_at), { addSuffix: true })}
                            </span>
                          </>
                        )}
                      </Box>
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Switch
                      checked={workflow.is_active}
                      onCheckedChange={(checked) =>
                        toggleWorkflow({ id: workflow.id, is_active: checked })
                      }
                    />
                    <Button size="sm" variant="outline">
                      <SettingsIcon sx={{ height: '1rem', width: '1rem' }} />
                    </Button>
                    <Button size="sm" variant="destructive">
                      <DeleteIcon sx={{ height: '1rem', width: '1rem' }} />
                    </Button>
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <BoltIcon sx={{ height: '3rem', width: '3rem', mx: 'auto', mb: 1, opacity: 0.5 }} />
              <p>No automation workflows</p>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>Create workflows to automate repetitive tasks</Box>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
