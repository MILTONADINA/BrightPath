import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AddIcon from "@mui/icons-material/Add";
import BoltIcon from "@mui/icons-material/Bolt";
import DeleteIcon from "@mui/icons-material/Delete";
import SettingsIcon from "@mui/icons-material/Settings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAutomationWorkflows } from "@/hooks/useAutomationWorkflows";
import { formatDistanceToNow } from "date-fns";

export function AutomationWorkflowsTab() {
  const { workflows, isLoading, toggleWorkflow } = useAutomationWorkflows();

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Automation Workflows</CardTitle>
              <CardDescription>
                Set up automated actions based on triggers
              </CardDescription>
            </div>
            <Button>
              <AddIcon className="h-4 w-4 mr-2" />
              Create Workflow
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div>Loading workflows...</div>
          ) : workflows && workflows.length > 0 ? (
            <div className="space-y-3">
              {workflows.map((workflow) => (
                <div key={workflow.id} className="flex items-start justify-between p-4 border rounded-lg">
                  <div className="flex gap-3 flex-1">
                    <BoltIcon className="h-5 w-5 text-muted-foreground mt-1" />
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-medium">{workflow.name}</p>
                        {workflow.is_active ? (
                          <Badge variant="secondary">Active</Badge>
                        ) : (
                          <Badge variant="outline">Inactive</Badge>
                        )}
                      </div>
                      {workflow.description && (
                        <p className="text-sm text-muted-foreground mb-2">
                          {workflow.description}
                        </p>
                      )}
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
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
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={workflow.is_active}
                      onCheckedChange={(checked) =>
                        toggleWorkflow({ id: workflow.id, is_active: checked })
                      }
                    />
                    <Button size="sm" variant="outline">
                      <SettingsIcon className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="destructive">
                      <DeleteIcon className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <BoltIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>No automation workflows</p>
              <p className="text-sm">Create workflows to automate repetitive tasks</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
