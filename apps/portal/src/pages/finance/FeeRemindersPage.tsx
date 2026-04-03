import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DeleteIcon from "@mui/icons-material/Delete";
import NotificationsIcon from "@mui/icons-material/Notifications";
import Box from "@mui/material/Box";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { useFeeRemindersData } from "@/hooks/useFeeRemindersData";
import { ReminderRuleDialog } from "@/components/finance/ReminderRuleDialog";

const Phone = ChatIcon;
const Mail = ChatIcon;
const MessageSquare = ChatIcon;

const channelIcons = {
  sms: Phone,
  email: Mail,
  whatsapp: MessageSquare,
};

export default function FeeRemindersPage() {
  const {
    rules,
    rulesLoading,
    templates,
    stats,
    logs,
    createRule,
    createTemplate,
    deleteRule,
    isAddRuleOpen,
    setIsAddRuleOpen,
    isAddTemplateOpen,
    setIsAddTemplateOpen,
    newRule,
    setNewRule,
    newTemplate,
    setNewTemplate,
    handleCreateRule,
    handleCreateTemplate,
    handleToggleRule,
    handleDeleteRule,
  } = useFeeRemindersData();

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, py: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Fee Reminders</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Configure automated fee payment reminders for parents
        </Box>
      </div>

      {/* Stats Cards */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Rules</CardTitle>
            <NotificationsIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.activeRules || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sent This Month</CardTitle>
            <ChatIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.sentThisMonth || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Delivery Rate</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.deliveryRate || 0}%</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Collection</CardTitle>
            <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>+{stats?.collectionImpact || 0}%</Box>
          </CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="rules" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList>
          <TabsTrigger value="rules">Reminder Rules</TabsTrigger>
          <TabsTrigger value="templates">Message Templates</TabsTrigger>
          <TabsTrigger value="logs">Send History</TabsTrigger>
        </TabsList>

        {/* Rules Tab */}
        <TabsContent value="rules">
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <CardTitle>Reminder Rules</CardTitle>
                <CardDescription>Configure when and how reminders are sent</CardDescription>
              </div>
              <ReminderRuleDialog
                open={isAddRuleOpen}
                onOpenChange={setIsAddRuleOpen}
                newRule={newRule}
                onRuleChange={setNewRule}
                onSubmit={handleCreateRule}
                isPending={createRule.isPending}
                templates={templates}
              />
            </CardHeader>
            <CardContent>
              {rulesLoading ? (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>Loading...</Box>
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
                      const ChannelIcon = channelIcons[rule.channel as keyof typeof channelIcons];
                      return (
                        <TableRow key={rule.id}>
                          <TableCell sx={{ fontWeight: 500 }}>{rule.name}</TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                              <AccessTimeIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                              {rule.trigger_type === "on_due_date"
                                ? "On due date"
                                : rule.trigger_type === "days_before_due"
                                ? `${rule.trigger_days}d before`
                                : `${rule.trigger_days}d after`}
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" sx={{ textTransform: 'capitalize' }}>
                              <ChannelIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                              {rule.channel}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {rule.min_amount_due > 0 ? `KES ${rule.min_amount_due.toLocaleString()}` : "Any"}
                          </TableCell>
                          <TableCell>-</TableCell>
                          <TableCell>
                            <Switch checked={rule.is_active} onCheckedChange={() => handleToggleRule(rule.id, rule.is_active)} />
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="icon" onClick={() => handleDeleteRule(rule.id)} disabled={deleteRule.isPending}>
                              <DeleteIcon sx={{ height: 16, width: 16 }} />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {rules?.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={7} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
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
            <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <CardTitle>Message Templates</CardTitle>
                <CardDescription>Create reusable message templates</CardDescription>
              </div>
              <Dialog open={isAddTemplateOpen} onOpenChange={setIsAddTemplateOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                    Add Template
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create Template</DialogTitle>
                    <DialogDescription>
                      Use variables: {"{student_name}"}, {"{amount}"}, {"{due_date}"}
                    </DialogDescription>
                  </DialogHeader>
                  <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
                    <Box sx={{ display: 'grid', gap: 1 }}>
                      <Label>Template Name</Label>
                      <Input placeholder="e.g., Friendly Reminder" value={newTemplate.name} onChange={(e) => setNewTemplate({ ...newTemplate, name: e.target.value })} />
                    </Box>
                    <Box sx={{ display: 'grid', gap: 1 }}>
                      <Label>Channel</Label>
                      <Select value={newTemplate.channel} onValueChange={(v) => setNewTemplate({ ...newTemplate, channel: v as typeof newTemplate.channel })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="sms">SMS</SelectItem>
                          <SelectItem value="email">Email</SelectItem>
                          <SelectItem value="whatsapp">WhatsApp</SelectItem>
                        </SelectContent>
                      </Select>
                    </Box>
                    <Box sx={{ display: 'grid', gap: 1 }}>
                      <Label>Message Content</Label>
                      <Textarea
                        placeholder="Dear Parent, {student_name}'s fee of KES {amount} is due on {due_date}..."
                        rows={4}
                        value={newTemplate.content}
                        onChange={(e) => setNewTemplate({ ...newTemplate, content: e.target.value })}
                      />
                    </Box>
                  </Box>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAddTemplateOpen(false)}>Cancel</Button>
                    <Button onClick={handleCreateTemplate} disabled={createTemplate.isPending || !newTemplate.name}>Create Template</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
                {templates?.map((template) => {
                  const ChannelIcon = channelIcons[template.channel as keyof typeof channelIcons];
                  return (
                    <Card key={template.id}>
                      <CardHeader sx={{ pb: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <CardTitle sx={{ fontSize: '1rem' }}>{template.name}</CardTitle>
                          <Badge variant="outline">
                            <ChannelIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                            {template.channel}
                          </Badge>
                        </Box>
                      </CardHeader>
                      <CardContent>
                        <Box component="p" className="line-clamp-3" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {template.body}
                        </Box>
                      </CardContent>
                    </Card>
                  );
                })}
              </Box>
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
                      <TableCell>{format(new Date(log.sent_at), "MMM d, h:mm a")}</TableCell>
                      <TableCell>{log.recipient_contact}</TableCell>
                      <TableCell sx={{ textTransform: 'capitalize' }}>{log.channel}</TableCell>
                      <TableCell>
                        <Badge variant={log.status === "delivered" ? "default" : log.status === "failed" ? "destructive" : "secondary"}>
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
    </Box>
  );
}
