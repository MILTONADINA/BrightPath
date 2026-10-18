import { useRef, useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import ChatIcon from "@mui/icons-material/Chat";
import {
  useConversations,
  useCreateConversation,
  useUnreadMessageCount,
  useAvailableTeachers,
} from "@/hooks/useConversations";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import Box from "@mui/material/Box";
import { ErrorState } from "@/components/shared/ErrorState";
import { ConversationList } from "./ConversationList";
import { MessageThread } from "./MessageThread";

export default function ConversationsPage() {
  const { hasRole } = useAuth();
  // INV-CONTRACT-004: /users/me/profile carries identity and tenant context,
  // while the independently fetched /auth/roles payload carries roles.
  const isParent = hasRole("parent");

  const {
    data: conversations,
    isLoading,
    error: conversationsError,
    refetch: refetchConversations,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useConversations();
  const {
    data: unreadCount,
    error: unreadCountError,
    refetch: refetchUnreadCount,
  } = useUnreadMessageCount();
  const {
    data: availableRecipients,
    error: recipientsError,
    refetch: refetchRecipients,
  } = useAvailableTeachers();
  const createConversation = useCreateConversation();

  const recipients = (availableRecipients ?? []) as Array<{
    id: string;
    first_name?: string;
    last_name?: string;
    email?: string;
  }>;

  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [isNewConversationOpen, setIsNewConversationOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [newConversation, setNewConversation] = useState({
    subject_line: "",
    recipient_id: "",
    student_id: "",
    initial_message: "",
  });
  const initialMessageAttempt = useRef<{
    fingerprint: string;
    clientMessageId: string;
  } | null>(null);

  const handleStartConversation = () => {
    if (
      !newConversation.subject_line ||
      !newConversation.initial_message ||
      !newConversation.recipient_id
    )
      return;

    const fingerprint = JSON.stringify(newConversation);
    if (initialMessageAttempt.current?.fingerprint !== fingerprint) {
      initialMessageAttempt.current = {
        fingerprint,
        clientMessageId: crypto.randomUUID(),
      };
    }

    createConversation.mutate(
      {
        // The selected recipient is always the other participant. createPTConversation
        // maps teacher_id -> participant_ids[0] and the backend auto-adds the creator,
        // so this works for both parent (recipient = teacher) and non-parent
        // (recipient = parent) callers. Sending self here would create a self-only thread.
        teacher_id: newConversation.recipient_id,
        student_id: newConversation.student_id,
        subject_line: newConversation.subject_line,
        initial_message: newConversation.initial_message,
        client_message_id: initialMessageAttempt.current.clientMessageId,
      },
      {
        onSuccess: (data) => {
          initialMessageAttempt.current = null;
          setIsNewConversationOpen(false);
          setNewConversation({
            subject_line: "",
            recipient_id: "",
            student_id: "",
            initial_message: "",
          });
          if (data) setSelectedConversation(data.id);
        },
      }
    );
  };

  const readError = conversationsError ?? unreadCountError ?? recipientsError;
  if (readError) {
    // INV-TRUTH-001: a failed conversation, unread-count, or recipient read leaves
    // those facts unknown; it must not become an empty inbox, zero badge, or empty picker.
    return (
      <ErrorState
        error={readError}
        title="Messages unavailable"
        message="We couldn't load your messaging data. Please try again."
        retry={() => {
          if (conversationsError) void refetchConversations();
          if (unreadCountError) void refetchUnreadCount();
          if (recipientsError) void refetchRecipients();
        }}
      />
    );
  }

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, py: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Messages</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            {isParent
              ? "Communicate with your child's teachers"
              : "Communicate with parents"}
          </Box>
        </div>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          {unreadCount && unreadCount > 0 && (
            <Badge variant="destructive">{unreadCount} unread</Badge>
          )}
          <Dialog open={isNewConversationOpen} onOpenChange={setIsNewConversationOpen}>
            <DialogTrigger asChild>
              <Button>
                <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                New Message
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Start New Conversation</DialogTitle>
                <DialogDescription>
                  Send a message to {isParent ? "a teacher" : "a parent"}
                </DialogDescription>
              </DialogHeader>
              <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
                <Box sx={{ display: 'grid', gap: 1 }}>
                  <Label>{isParent ? "Teacher" : "Recipient"}</Label>
                  <Select
                    value={newConversation.recipient_id}
                    onValueChange={(value) =>
                      setNewConversation({ ...newConversation, recipient_id: value })
                    }
                  >
                    <SelectTrigger aria-label="Recipient">
                      <SelectValue placeholder="Select a recipient" />
                    </SelectTrigger>
                    <SelectContent>
                      {recipients.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {`${r.first_name ?? ""} ${r.last_name ?? ""}`.trim() ||
                            r.email ||
                            r.id}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Box>
                <Box sx={{ display: 'grid', gap: 1 }}>
                  <Label>Subject</Label>
                  <Input
                    placeholder="What is this about?"
                    value={newConversation.subject_line}
                    onChange={(e) =>
                      setNewConversation({ ...newConversation, subject_line: e.target.value })
                    }
                  />
                </Box>
                <Box sx={{ display: 'grid', gap: 1 }}>
                  <Label>Message</Label>
                  <Textarea
                    placeholder="Type your message..."
                    rows={4}
                    value={newConversation.initial_message}
                    onChange={(e) =>
                      setNewConversation({ ...newConversation, initial_message: e.target.value })
                    }
                  />
                </Box>
              </Box>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsNewConversationOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleStartConversation}
                  disabled={
                    createConversation.isPending ||
                    !newConversation.subject_line ||
                    !newConversation.initial_message ||
                    !newConversation.recipient_id
                  }
                >
                  Send
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', md: 'repeat(3, 1fr)' }, gap: 3, height: 'calc(100vh-200px)' }}>
        <ConversationList
          conversations={conversations}
          isLoading={isLoading}
          isParent={isParent}
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          selectedConversation={selectedConversation}
          onSelectConversation={setSelectedConversation}
          hasMore={hasNextPage}
          isLoadingMore={isFetchingNextPage}
          onLoadMore={() => void fetchNextPage()}
        />

        <Card sx={{ gridColumn: { md: 'span 2' } }}>
          {selectedConversation ? (
            <MessageThread conversationId={selectedConversation} />
          ) : (
            <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'text.secondary' }}>
              <Box sx={{ textAlign: 'center' }}>
                <ChatIcon sx={{ height: 64, width: 64, mx: 'auto', mb: 2, opacity: 0.5 }} />
                <Box component="p" sx={{ fontSize: '1.125rem' }}>Select a conversation</Box>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>
                  Choose from your conversations or start a new one
                </Box>
              </Box>
            </Box>
          )}
        </Card>
      </Box>
    </Box>
  );
}
