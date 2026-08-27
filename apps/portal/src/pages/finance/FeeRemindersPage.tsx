import AddIcon from "@mui/icons-material/Add";
import ChatIcon from "@mui/icons-material/Chat";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFeeRemindersData } from "@/hooks/useFeeRemindersData";
import { WHATSAPP_CAPABILITY } from "@/lib/communication-channel-capabilities";
import { FeeRemindersLogsTab } from "./FeeRemindersLogsTab";
import { FeeReminderRulesTab } from "./FeeReminderRulesTab";
import { FeesSummaryStats } from "./FeesSummaryStats";
import { FeeRemindersReadState } from "./fee-reminders-read-state-helper";

const Phone = ChatIcon;
const Mail = ChatIcon;
const MessageSquare = ChatIcon;

const channelIcons = {
  sms: Phone,
  email: Mail,
  whatsapp: MessageSquare,
};

export default function FeeRemindersPage() {
  const reminderData = useFeeRemindersData();
  const {
    isLoading,
    error,
    refetch,
    templates,
    stats,
    logs,
    createTemplate,
    isAddTemplateOpen,
    setIsAddTemplateOpen,
    newTemplate,
    setNewTemplate,
    handleCreateTemplate,
  } = reminderData;

  const readState = FeeRemindersReadState({
    isLoading,
    error,
    retry: () => void refetch(),
  });
  if (readState) return readState;

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, py: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Fee Reminders</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Configure automated fee payment reminders for parents
        </Box>
      </div>

      <FeesSummaryStats stats={stats} activeRules={reminderData.rulesActiveTotal} />

      <Tabs defaultValue="rules" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList>
          <TabsTrigger value="rules">Reminder Rules</TabsTrigger>
          <TabsTrigger value="templates">Message Templates</TabsTrigger>
          <TabsTrigger value="logs">Send History</TabsTrigger>
        </TabsList>

        {/* Rules Tab */}
        <TabsContent value="rules">
          <FeeReminderRulesTab data={reminderData} />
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
                          <SelectItem value="whatsapp" disabled={!WHATSAPP_CAPABILITY.available}>
                            WhatsApp (Unavailable)
                          </SelectItem>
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
                  // The wire field is `type`, not `channel` — the backend's
                  // toDto emits `type: m.channel?.[0] ?? 'email'` and the
                  // portal's own MessageTemplate contract declares `type` with
                  // no `channel` member. Reading `channel` yielded undefined,
                  // so `<ChannelIcon/>` was React.createElement(undefined) and
                  // the whole Message Templates tab threw "Element type is
                  // invalid". Fall back rather than render an undefined element.
                  const ChannelIcon =
                    channelIcons[template.type as keyof typeof channelIcons] ?? Mail;
                  return (
                    <Card key={template.id}>
                      <CardHeader sx={{ pb: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <CardTitle sx={{ fontSize: '1rem' }}>{template.name}</CardTitle>
                          <Badge variant="outline">
                            <ChannelIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                            {template.type}
                          </Badge>
                        </Box>
                      </CardHeader>
                      <CardContent>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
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
          <FeeRemindersLogsTab logs={logs} />
        </TabsContent>
      </Tabs>
    </Box>
  );
}
