import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ChatIcon from "@mui/icons-material/Chat";
import DeleteIcon from "@mui/icons-material/Delete";
import Box from "@mui/material/Box";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ReminderRuleDialog } from "@/components/finance/ReminderRuleDialog";
import { useFeeRemindersData } from "@/hooks/useFeeRemindersData";

const channelIcons = {
  sms: ChatIcon,
  email: ChatIcon,
  whatsapp: ChatIcon,
};

export function FeeReminderRulesTab({
  data,
}: {
  data: ReturnType<typeof useFeeRemindersData>;
}) {
  const {
    rules,
    rulesTotal,
    rulesActiveTotal,
    rulesHasMore,
    rulesFetchingMore,
    rulesLoadMoreError,
    rulesSnapshotConflict,
    restartRulesFromFirstPage,
    fetchMoreRules,
    rulesLoading,
    templates,
    createRule,
    deleteRule,
    isAddRuleOpen,
    setIsAddRuleOpen,
    newRule,
    setNewRule,
    handleCreateRule,
    handleToggleRule,
    handleDeleteRule,
  } = data;

  return (
    <Card>
      <CardHeader sx={{ display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <CardTitle>Reminder Rules</CardTitle>
          <CardDescription>
            Configure when and how reminders are sent
            {typeof rulesTotal === "number" && ` — showing ${rules?.length ?? 0} of ${rulesTotal}`}
            {typeof rulesActiveTotal === "number" && ` (${rulesActiveTotal} active total)`}
          </CardDescription>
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
        {rulesSnapshotConflict ? (
          <Box
            role="alert"
            sx={{ alignItems: "center", bgcolor: "warning.lighter", borderRadius: 1, color: "warning.dark", display: "flex", flexWrap: "wrap", gap: 2, justifyContent: "space-between", p: 2 }}
          >
            <Box component="span">
              Reminder rules changed while older rows were loading. Restart to avoid showing a mixed snapshot.
            </Box>
            <Button variant="outline" onClick={() => void restartRulesFromFirstPage()}>
              Restart from first page
            </Button>
          </Box>
        ) : rulesLoading ? (
          <Box sx={{ textAlign: "center", py: 4, color: "text.secondary" }}>Loading...</Box>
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
                const primaryChannel = rule.channels?.[0] ?? "sms";
                const ChannelIcon = channelIcons[primaryChannel as keyof typeof channelIcons] ?? ChatIcon;
                return (
                  <TableRow key={rule.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{rule.name}</TableCell>
                    <TableCell>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                        <AccessTimeIcon sx={{ height: 16, width: 16, color: "text.secondary" }} />
                        {rule.trigger_type === "on_due"
                          ? "On due date"
                          : rule.trigger_type === "before_due"
                            ? `${rule.days_offset}d before`
                            : `${rule.days_offset}d after`}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" sx={{ textTransform: "capitalize" }}>
                        <ChannelIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                        {rule.channels?.join(", ") || primaryChannel}
                      </Badge>
                    </TableCell>
                    <TableCell>-</TableCell>
                    <TableCell>-</TableCell>
                    <TableCell>
                      <Switch checked={rule.is_enabled} onCheckedChange={() => handleToggleRule(rule.id, rule.is_enabled)} />
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" aria-label={`Delete ${rule.name}`} onClick={() => handleDeleteRule(rule.id)} disabled={deleteRule.isPending}>
                        <DeleteIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
              {rules?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} sx={{ textAlign: "center", py: 4, color: "text.secondary" }}>
                    No reminder rules yet. Create one to get started.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
        {!rulesSnapshotConflict && rulesLoadMoreError ? (
          <Box
            role="alert"
            sx={{
              alignItems: "center",
              bgcolor: "error.lighter",
              borderRadius: 1,
              color: "error.main",
              display: "flex",
              flexWrap: "wrap",
              gap: 2,
              justifyContent: "space-between",
              mt: 2,
              p: 2,
            }}
          >
            <Box component="span">
              Could not load older rules. The rules already loaded are still available.
            </Box>
            <Button
              variant="outline"
              onClick={() => void fetchMoreRules()}
              disabled={rulesFetchingMore}
            >
              {rulesFetchingMore ? "Retrying…" : "Retry loading older rules"}
            </Button>
          </Box>
        ) : !rulesSnapshotConflict && rulesHasMore ? (
          <Box sx={{ display: "flex", justifyContent: "center", pt: 2 }}>
            <Button variant="outline" onClick={() => void fetchMoreRules()} disabled={rulesFetchingMore}>
              {rulesFetchingMore
                ? "Loading older rules…"
                : `Load older rules${typeof rulesTotal === "number" ? ` (${Math.max(rulesTotal - (rules?.length ?? 0), 0)} remaining)` : ""}`}
            </Button>
          </Box>
        ) : null}
      </CardContent>
    </Card>
  );
}
