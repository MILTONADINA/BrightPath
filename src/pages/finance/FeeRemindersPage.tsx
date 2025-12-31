import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CancelIcon from "@mui/icons-material/Cancel";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DeleteIcon from "@mui/icons-material/Delete";
import MailIcon from "@mui/icons-material/Mail";
import NotificationsIcon from "@mui/icons-material/Notifications";
import PhoneIcon from "@mui/icons-material/Phone";
import {
  useFeeReminderRules,
  useMessageTemplates,
  useCreateFeeReminderRule,
  useUpdateFeeReminderRule,
  useDeleteFeeReminderRule,
  useCreateMessageTemplate,
  useFeeReminderStats,
  useFeeReminderLogs,
} from "@/hooks/useFeeReminders";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format } from "date-fns";
import { toast } from "sonner";

export default function FeeRemindersPage() {
  const { data: rules, isLoading: rulesLoading } = useFeeReminderRules();
  const { data: templates } = useMessageTemplates();
  const { data: stats } = useFeeReminderStats();
  const { data: logs } = useFeeReminderLogs({ limit: 50 });

  const createRule = useCreateFeeReminderRule();
  const updateRule = useUpdateFeeReminderRule();
  const deleteRule = useDeleteFeeReminderRule();
  const createTemplate = useCreateMessageTemplate();

  const [isAddRuleOpen, setIsAddRuleOpen] = useState(false);
  const [isAddTemplateOpen, setIsAddTemplateOpen] = useState(false);
  const [newRule, setNewRule] = useState({
    name: "",
    trigger_type: "days_before_due" as const,
    trigger_days: 7,
    channel: "sms" as const,
    min_amount_due: 0,
    template_id: "",
  });
  const [newTemplate, setNewTemplate] = useState({
    name: "",
    content: "",
    channel: "sms" as const,
  });

  const handleCreateRule = () => {
    createRule.mutate(newRule, {
      onSuccess: () => {
        setIsAddRuleOpen(false);
        setNewRule({
          name: "",
          trigger_type: "days_before_due",
          trigger_days: 7,
          channel: "sms",
          min_amount_due: 0,
          template_id: "",
        });
        toast.success("Reminder rule created");
      },
    });
  };

  const handleCreateTemplate = () => {
    createTemplate.mutate(newTemplate, {
      onSuccess: () => {
        setIsAddTemplateOpen(false);
        setNewTemplate({ name: "", content: "", channel: "sms" });
        toast.success("Template created");
      },
    });
  };

  const handleToggleRule = (ruleId: string, currentStatus: boolean) => {
    updateRule.mutate({ id: ruleId, is_active: !currentStatus });
  };

  const handleDeleteRule = (ruleId: string) => {
    if (confirm("Are you sure you want to delete this reminder rule?")) {
      deleteRule.mutate(ruleId);
    }
  };

  const channelIcons = {
    sms: Phone,
    email: Mail,
    whatsapp: MessageSquare,
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Fee Reminders</h1>
        <p className="text-muted-foreground">
          Configure automated fee payment reminders for parents
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Active Rules</CardTitle>
            <NotificationsIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.activeRules || 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Sent This Month
            </CardTitle>
            <ChatIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats?.sentThisMonth || 0}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Delivery Rate</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats?.deliveryRate || 0}%
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Avg Collection
            </CardTitle>
            <AttachMoneyIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              +{stats?.collectionImpact || 0}%
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="rules" className="space-y-4">
        <TabsList>
          <TabsTrigger value="rules">Reminder Rules</TabsTrigger>
          <TabsTrigger value="templates">Message Templates</TabsTrigger>
          <TabsTrigger value="logs">Send History</TabsTrigger>
        </TabsList>

        {/* Rules Tab */}
        <TabsContent value="rules">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Reminder Rules</CardTitle>
                <CardDescription>
                  Configure when and how reminders are sent
                </CardDescription>
              </div>
              <Dialog open={isAddRuleOpen} onOpenChange={setIsAddRuleOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <AddIcon className="h-4 w-4 mr-2" />
                    Add Rule
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create Reminder Rule</DialogTitle>
                    <DialogDescription>
                      Set up an automated fee reminder
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label>Rule Name</Label>
                      <Input
                        placeholder="e.g., 7-Day Reminder"
                        value={newRule.name}
                        onChange={(e) =>
                          setNewRule({ ...newRule, name: e.target.value })
                        }
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label>Trigger</Label>
                        <Select
                          value={newRule.trigger_type}
                          onValueChange={(v) =>
                            setNewRule({
                              ...newRule,
                              trigger_type: v as typeof newRule.trigger_type,
                            })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="days_before_due">
                              Days Before Due
                            </SelectItem>
                            <SelectItem value="days_after_due">
                              Days After Due
                            </SelectItem>
                            <SelectItem value="on_due_date">
                              On Due Date
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label>Days</Label>
                        <Input
                          type="number"
                          value={newRule.trigger_days}
                          onChange={(e) =>
                            setNewRule({
                              ...newRule,
                              trigger_days: parseInt(e.target.value),
                            })
                          }
                          disabled={newRule.trigger_type === "on_due_date"}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label>Channel</Label>
                        <Select
                          value={newRule.channel}
                          onValueChange={(v) =>
                            setNewRule({
                              ...newRule,
                              channel: v as typeof newRule.channel,
                            })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="sms">SMS</SelectItem>
                            <SelectItem value="email">Email</SelectItem>
                            <SelectItem value="whatsapp">WhatsApp</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label>Min. Amount (KES)</Label>
                        <Input
                          type="number"
                          value={newRule.min_amount_due}
                          onChange={(e) =>
                            setNewRule({
                              ...newRule,
                              min_amount_due: parseInt(e.target.value),
                            })
                          }
                        />
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label>Message Template</Label>
                      <Select
                        value={newRule.template_id}
                        onValueChange={(v) =>
                          setNewRule({ ...newRule, template_id: v })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select a template" />
                        </SelectTrigger>
                        <SelectContent>
                          {templates?.map((t) => (
                            <SelectItem key={t.id} value={t.id}>
                              {t.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button
                      variant="outline"
                      onClick={() => setIsAddRuleOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleCreateRule}
                      disabled={createRule.isPending || !newRule.name}
                    >
                      Create Rule
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {rulesLoading ? (
                <div className="text-center py-8 text-muted-foreground">
                  Loading...
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Rule Name</TableHead>
                      <TableHead>Trigger</TableHead>
                      <TableHead>Channel</TableHead>
                      <TableHead>Min Amount</TableHead>
                      <TableHead>Sent</TableHead>
                      <TableHead>Active</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rules?.map((rule) => {
                      const ChannelIcon =
                        channelIcons[rule.channel as keyof typeof channelIcons];
                      return (
                        <TableRow key={rule.id}>
                          <TableCell className="font-medium">
                            {rule.name}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <AccessTimeIcon className="h-4 w-4 text-muted-foreground" />
                              {rule.trigger_type === "on_due_date"
                                ? "On due date"
                                : rule.trigger_type === "days_before_due"
                                ? `${rule.trigger_days}d before`
                                : `${rule.trigger_days}d after`}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="capitalize">
                              <ChannelIcon className="h-3 w-3 mr-1" />
                              {rule.channel}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {rule.min_amount_due > 0
                              ? `KES ${rule.min_amount_due.toLocaleString()}`
                              : "Any"}
                          </TableCell>
                          <TableCell>-</TableCell>
                          <TableCell>
                            <Switch
                              checked={rule.is_active}
                              onCheckedChange={() =>
                                handleToggleRule(rule.id, rule.is_active)
                              }
                            />
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteRule(rule.id)}
                              disabled={deleteRule.isPending}
                            >
                              <DeleteIcon className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {rules?.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="text-center py-8 text-muted-foreground"
                        >
                          No reminder rules yet. Create one to get started.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Templates Tab */}
        <TabsContent value="templates">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Message Templates</CardTitle>
                <CardDescription>
                  Create reusable message templates
                </CardDescription>
              </div>
              <Dialog
                open={isAddTemplateOpen}
                onOpenChange={setIsAddTemplateOpen}
              >
                <DialogTrigger asChild>
                  <Button>
                    <AddIcon className="h-4 w-4 mr-2" />
                    Add Template
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create Template</DialogTitle>
                    <DialogDescription>
                      Use variables: {"{student_name}"}, {"{amount}"},{" "}
                      {"{due_date}"}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label>Template Name</Label>
                      <Input
                        placeholder="e.g., Friendly Reminder"
                        value={newTemplate.name}
                        onChange={(e) =>
                          setNewTemplate({
                            ...newTemplate,
                            name: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label>Channel</Label>
                      <Select
                        value={newTemplate.channel}
                        onValueChange={(v) =>
                          setNewTemplate({
                            ...newTemplate,
                            channel: v as typeof newTemplate.channel,
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="sms">SMS</SelectItem>
                          <SelectItem value="email">Email</SelectItem>
                          <SelectItem value="whatsapp">WhatsApp</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Message Content</Label>
                      <Textarea
                        placeholder="Dear Parent, {student_name}'s fee of KES {amount} is due on {due_date}..."
                        rows={4}
                        value={newTemplate.content}
                        onChange={(e) =>
                          setNewTemplate({
                            ...newTemplate,
                            content: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button
                      variant="outline"
                      onClick={() => setIsAddTemplateOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleCreateTemplate}
                      disabled={createTemplate.isPending || !newTemplate.name}
                    >
                      Create Template
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {templates?.map((template) => {
                  const ChannelIcon =
                    channelIcons[template.channel as keyof typeof channelIcons];
                  return (
                    <Card key={template.id}>
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-base">
                            {template.name}
                          </CardTitle>
                          <Badge variant="outline">
                            <ChannelIcon className="h-3 w-3 mr-1" />
                            {template.channel}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm text-muted-foreground line-clamp-3">
                          {template.body}
                        </p>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Logs Tab */}
        <TabsContent value="logs">
          <Card>
            <CardHeader>
              <CardTitle>Send History</CardTitle>
              <CardDescription>Recent reminder delivery log</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Sent</TableHead>
                    <TableHead>Recipient</TableHead>
                    <TableHead>Channel</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Rule</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs?.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell>
                        {format(new Date(log.sent_at), "MMM d, h:mm a")}
                      </TableCell>
                      <TableCell>{log.recipient_contact}</TableCell>
                      <TableCell className="capitalize">
                        {log.channel}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            log.status === "delivered"
                              ? "default"
                              : log.status === "failed"
                              ? "destructive"
                              : "secondary"
                          }
                        >
                          {log.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{log.rule_name || "-"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
