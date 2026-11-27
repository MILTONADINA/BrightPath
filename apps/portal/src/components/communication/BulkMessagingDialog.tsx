import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import PeopleIcon from "@mui/icons-material/People";
import CircularProgress from "@mui/material/CircularProgress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Box } from "@mui/material";
import { useAuth } from "@/contexts/AuthContext";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  fetchBroadcastRecipientCounts,
  sendBroadcastByRecipientType,
  type BroadcastRecipientCounts,
} from "@/lib/api/communication";

interface BulkMessagingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// Audience values accepted by POST /communication/messages/broadcast
// (backend AUDIENCE map: all | all_parents | all_staff | all_students).
const RECIPIENT_GROUPS: { id: keyof BroadcastRecipientCounts; name: string }[] = [
  { id: "all", name: "Everyone" },
  { id: "all_students", name: "All Students" },
  { id: "all_parents", name: "All Parents" },
  { id: "all_staff", name: "All Staff" },
];

export function BulkMessagingDialog({
  open,
  onOpenChange,
}: BulkMessagingDialogProps) {
  const { profile } = useAuth();
  const [message, setMessage] = useState("");
  const [selectedGroup, setSelectedGroup] =
    useState<keyof BroadcastRecipientCounts | "">("");

  // Real recipient counts per audience (GET /communication/broadcast/recipient-counts).
  const {
    data: recipientCounts,
    isLoading: countsLoading,
    isError: countsError,
    error: countsQueryError,
    refetch: refetchRecipientCounts,
  } = useQuery({
    queryKey: ["broadcast-recipient-counts", profile?.tenant_id],
    queryFn: () => fetchBroadcastRecipientCounts(profile?.tenant_id ?? undefined),
    enabled: open && !!profile?.tenant_id,
  });

  const sendMutation = useMutation({
    mutationFn: async () => {
      if (!selectedGroup) throw new Error("Select a recipient group");
      return sendBroadcastByRecipientType({
        subject: "Bulk message",
        body: message.trim(),
        priority: "normal",
        recipientType: selectedGroup,
      });
    },
    onSuccess: (result) => {
      const count = result?.recipientCount ?? 0;
      toast.success(
        `Message queued for ${count} recipient${count === 1 ? "" : "s"}`,
      );
      setMessage("");
      setSelectedGroup("");
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to send bulk message");
    },
  });

  const totalRecipients = useMemo(() => {
    if (!selectedGroup || !recipientCounts) return 0;
    return recipientCounts[selectedGroup] ?? 0;
  }, [selectedGroup, recipientCounts]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle>Bulk Messaging</DialogTitle>
          <DialogDescription>
            Send messages to multiple recipients at once
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Recipient Group</Label>
            <Select
              value={selectedGroup}
              onValueChange={(value) =>
                setSelectedGroup(value as keyof BroadcastRecipientCounts)
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select recipient group" />
              </SelectTrigger>
              <SelectContent>
                {RECIPIENT_GROUPS.map((group) => (
                  <SelectItem key={group.id} value={group.id}>
                    {group.name}
                    {recipientCounts
                      ? ` (${recipientCounts[group.id] ?? 0} recipients)`
                      : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {countsLoading && (
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Loading recipient counts...
              </Box>
            )}
            {countsError && (
              <ErrorState
                error={countsQueryError}
                title="Recipient counts unavailable"
                message="We couldn't verify the audience size. Retry before sending so the preview cannot be mistaken for zero recipients."
                retry={() => void refetchRecipientCounts()}
                retryLabel="Retry counts"
              />
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="message">Message Content</Label>
            <Textarea
              id="message"
              placeholder="Type your message here..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={6}
            />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              {message.length} / 1000 characters
            </Box>
          </Box>

          <Box sx={{ borderRadius: 2, bgcolor: 'grey.100', p: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PeopleIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
                <Box component="span" sx={{ fontWeight: 500 }}>Total Recipients:</Box>
              </Box>
              <Badge variant="default" sx={{ fontSize: '1.125rem' }}>
                {totalRecipients}
              </Badge>
            </Box>
          </Box>
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={
              !message.trim() || !selectedGroup || countsError || !recipientCounts || sendMutation.isPending
            }
            onClick={() => sendMutation.mutate()}
          >
            {sendMutation.isPending && (
              <CircularProgress size={16} sx={{ color: 'inherit', mr: 1 }} />
            )}
            Send Messages
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
