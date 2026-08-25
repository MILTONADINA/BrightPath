/**
 * Reminder Rule Dialog - create new fee reminder rules
 * Extracted from FeeRemindersPage
 */

import Box from "@mui/material/Box";
import AddIcon from "@mui/icons-material/Add";
import { Button } from "@/components/ui/button";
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
import type { NewRuleData } from "@/hooks/useFeeRemindersData";
import { WHATSAPP_CAPABILITY } from "@/lib/communication-channel-capabilities";

interface ReminderRuleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  newRule: NewRuleData;
  onRuleChange: (rule: NewRuleData) => void;
  onSubmit: () => void;
  isPending: boolean;
  templates: Array<{ id: string; name: string }> | undefined;
}

export function ReminderRuleDialog({
  open,
  onOpenChange,
  newRule,
  onRuleChange,
  onSubmit,
  isPending,
  templates,
}: ReminderRuleDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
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
        <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
          <Box sx={{ display: 'grid', gap: 1 }}>
            <Label>Rule Name</Label>
            <Input
              placeholder="e.g., 7-Day Reminder"
              value={newRule.name}
              onChange={(e) => onRuleChange({ ...newRule, name: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label>Trigger</Label>
              <Select
                value={newRule.trigger_type}
                onValueChange={(v) =>
                  onRuleChange({ ...newRule, trigger_type: v as typeof newRule.trigger_type })
                }
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="before_due">Days Before Due</SelectItem>
                  <SelectItem value="on_due">On Due Date</SelectItem>
                  <SelectItem value="after_due">Days After Due</SelectItem>
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label>Days</Label>
              <Input
                type="number"
                value={newRule.days_offset}
                onChange={(e) =>
                  onRuleChange({ ...newRule, days_offset: parseInt(e.target.value) || 0 })
                }
                disabled={newRule.trigger_type === "on_due"}
              />
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gap: 1 }}>
            <Label>Channel</Label>
            <Select
              value={newRule.channels[0] ?? "sms"}
              onValueChange={(v) =>
                onRuleChange({ ...newRule, channels: [v] })
              }
            >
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
            <Label>Message Template</Label>
            <Select
              value={newRule.message_template_id}
              onValueChange={(v) => onRuleChange({ ...newRule, message_template_id: v })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a template" />
              </SelectTrigger>
              <SelectContent>
                {templates?.map((t) => (
                  <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={onSubmit} disabled={isPending || !newRule.name}>
            Create Rule
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
