import { useState, useEffect, useRef } from "react";
import SendIcon from "@mui/icons-material/Send";
import {
  useConversationMessages,
  useSendMessage,
  useMarkMessagesRead,
} from "@/hooks/useConversations";
import { useAuth } from "@/contexts/AuthContext";
import { CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CardContent } from "@/components/ui/card";
import { format } from "date-fns";
import Box from "@mui/material/Box";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  BlockedNotice,
  MessageSafetyActions,
  RetractedMessage,
} from "@/components/communication-safety/ThreadSafetyNotices";
import { isRetracted } from "@/components/communication-safety/ThreadSafetyNotices.helpers";
import { OfflineBanner } from "@/components/communication-safety/SafetyStates";
import { useOnline } from "@/components/communication-safety/hooks";

export function MessageThread({ conversationId }: { conversationId: string }) {
  const { profile } = useAuth();
  const {
    data: messages,
    isLoading,
    error,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useConversationMessages(conversationId);
  const sendMessage = useSendMessage();
  const markMessagesRead = useMarkMessagesRead();
  const [newMessage, setNewMessage] = useState("");
  // features/feature-09 US-09.1: once the caller blocks a participant, the
  // composer is replaced by the blocked state.
  const [blocked, setBlocked] = useState(false);
  const online = useOnline();
  const scrollRef = useRef<HTMLDivElement>(null);
  const loadingOlderRef = useRef(false);

  // Mark messages as read when viewing
  useEffect(() => {
    if (conversationId) {
      markMessagesRead.mutate(conversationId);
    }
  }, [conversationId, markMessagesRead]);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (loadingOlderRef.current) {
      loadingOlderRef.current = false;
      return;
    }
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const loadOlder = async () => {
    const viewport = scrollRef.current;
    const previousHeight = viewport?.scrollHeight ?? 0;
    loadingOlderRef.current = true;
    await fetchNextPage();
    requestAnimationFrame(() => {
      if (viewport) viewport.scrollTop += viewport.scrollHeight - previousHeight;
    });
  };

  const handleSend = () => {
    if (!newMessage.trim() || blocked || !online) return;
    sendMessage.mutate(
      { conversationId, message: newMessage },
      {
        onSuccess: () => setNewMessage(""),
      }
    );
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (error) {
    // INV-TRUTH-001: a rejected thread read means the message inventory is
    // unknown; rendering "No messages yet" would turn an outage into data.
    return (
      <ErrorState
        error={error}
        title="Conversation unavailable"
        message="We couldn't load this conversation. Please try again."
        retry={() => void refetch()}
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <CardHeader sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <CardTitle sx={{ fontSize: '1.125rem' }}>Conversation</CardTitle>
      </CardHeader>
      <CardContent sx={{ flex: 1, p: 0, overflow: 'hidden' }}>
        <ScrollArea ref={scrollRef} sx={{ height: 'calc(100vh-420px)', p: 2 }}>
          {isLoading ? (
            <Box sx={{ textAlign: 'center', color: 'text.secondary' }}>
              Loading messages...
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {hasNextPage && (
                <Button
                  variant="outline"
                  onClick={() => void loadOlder()}
                  disabled={isFetchingNextPage}
                  sx={{ alignSelf: 'center' }}
                >
                  {isFetchingNextPage ? "Loading…" : "Load older messages"}
                </Button>
              )}
              {messages?.map((msg) => {
                const isOwn = msg.sender_id === profile?.id;
                return (
                  <Box
                    key={msg.id}
                    sx={{ display: 'flex', justifyContent: isOwn ? 'flex-end' : 'flex-start' }}
                  >
                    <Box
                      sx={{ maxWidth: '70%', borderRadius: 1, p: 1.5, bgcolor: isOwn ? 'primary.main' : 'action.hover', color: isOwn ? 'primary.contrastText' : 'text.primary' }}
                    >
                      {isRetracted(msg) ? (
                        <RetractedMessage />
                      ) : (
                        <Box component="p" sx={{ fontSize: '0.875rem', whiteSpace: 'pre-wrap' }}>
                          {msg.message}
                        </Box>
                      )}
                      <Box component="p" sx={{ fontSize: '0.75rem', mt: 0.5, color: isOwn ? 'primary.contrastText' : 'text.secondary', opacity: isOwn ? 0.7 : 1 }}>
                        {format(new Date(msg.created_at), "MMM d, h:mm a")}
                      </Box>
                      {!isOwn && !isRetracted(msg) && (
                        <MessageSafetyActions
                          conversationId={conversationId}
                          messageId={msg.id}
                          senderId={msg.sender_id}
                          onBlocked={() => setBlocked(true)}
                        />
                      )}
                    </Box>
                  </Box>
                );
              })}
              {messages?.length === 0 && (
                <Box sx={{ textAlign: 'center', color: 'text.secondary', py: 4 }}>
                  No messages yet. Send the first message!
                </Box>
              )}
            </Box>
          )}
        </ScrollArea>
      </CardContent>
      <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
        {!online && <OfflineBanner />}
        {blocked ? (
          <BlockedNotice />
        ) : (
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Textarea
            placeholder="Type a message..."
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            sx={{ minHeight: '80px' }}
          />
          <Button
            onClick={handleSend}
            disabled={!online || sendMessage.isPending || !newMessage.trim()}
            aria-label="Send message"
            sx={{ alignSelf: 'flex-end', minHeight: 48, minWidth: 48 }}
          >
            <SendIcon sx={{ height: 16, width: 16 }} />
          </Button>
        </Box>
        )}
      </Box>
    </Box>
  );
}
