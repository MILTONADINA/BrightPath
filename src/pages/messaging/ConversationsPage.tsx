import { useState, useEffect, useRef } from "react";
import AddIcon from "@mui/icons-material/Add";
import ChatIcon from "@mui/icons-material/Chat";
import PersonIcon from "@mui/icons-material/Person";
import SearchIcon from "@mui/icons-material/Search";
import SendIcon from "@mui/icons-material/Send";
import {
  useConversations,
  useConversationMessages,
  useCreateConversation,
  useSendMessage,
  useMarkMessagesRead,
  useUnreadMessageCount,
} from "@/hooks/useConversations";
import { useAuth } from "@/contexts/AuthContext";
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
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { format, formatDistanceToNow } from "date-fns";
import Box from "@mui/material/Box";

export default function ConversationsPage() {
  const { profile } = useAuth();
  const isParent = profile?.role === "parent";

  const { data: conversations, isLoading } = useConversations();
  const { data: unreadCount } = useUnreadMessageCount();
  const createConversation = useCreateConversation();

  const [selectedConversation, setSelectedConversation] = useState<
    string | null
  >(null);
  const [isNewConversationOpen, setIsNewConversationOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [newConversation, setNewConversation] = useState({
    subject_line: "",
    recipient_id: "",
    student_id: "",
    initial_message: "",
  });

  const filteredConversations = conversations?.filter((conv) => {
    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    // Determine other participant based on role
    const otherPerson = isParent ? conv.teacher : conv.parent;
    return (
      conv.subject_line?.toLowerCase().includes(search) ||
      otherPerson?.first_name?.toLowerCase().includes(search) ||
      otherPerson?.last_name?.toLowerCase().includes(search)
    );
  });

  const handleStartConversation = () => {
    if (!newConversation.subject_line || !newConversation.initial_message)
      return;

    createConversation.mutate(
      {
        teacher_id: isParent ? newConversation.recipient_id : profile?.id ?? "",
        parent_id: isParent ? profile?.id ?? "" : newConversation.recipient_id,
        student_id: newConversation.student_id,
        subject_line: newConversation.subject_line,
        initial_message: newConversation.initial_message,
      },
      {
        onSuccess: (data) => {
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
          <Dialog
            open={isNewConversationOpen}
            onOpenChange={setIsNewConversationOpen}
          >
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
                  <Label>Subject</Label>
                  <Input
                    placeholder="What is this about?"
                    value={newConversation.subject_line}
                    onChange={(e) =>
                      setNewConversation({
                        ...newConversation,
                        subject_line: e.target.value,
                      })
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
                      setNewConversation({
                        ...newConversation,
                        initial_message: e.target.value,
                      })
                    }
                  />
                </Box>
              </Box>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setIsNewConversationOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleStartConversation}
                  disabled={
                    createConversation.isPending ||
                    !newConversation.subject_line
                  }
                >
                  Send
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Box>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(1, minmax(0, 1fr))', gap: 3, height: 'calc(100vh-200px)' }}>
        {/* Conversation List */}
        <Card sx={{ gridColumn: { md: 'span 1' } }}>
          <CardHeader sx={{ pb: 1 }}>
            <Box sx={{ position: 'relative' }}>
              <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                placeholder="Search conversations..."
                sx={{ pl: 5 }}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </Box>
          </CardHeader>
          <CardContent sx={{ p: 0 }}>
            <ScrollArea sx={{ height: 'calc(100vh-320px)' }}>
              {isLoading ? (
                <Box sx={{ p: 2, textAlign: 'center', color: 'text.secondary' }}>
                  Loading...
                </Box>
              ) : (
                <Box sx={{ '& > *': { borderBottom: 1, borderColor: 'divider' } }}>
                  {filteredConversations?.map((conv) => {
                    // Determine other participant based on role
                    const otherPerson = isParent ? conv.teacher : conv.parent;
                    return (
                      <Box
                        component="button"
                        key={conv.id}
                        aria-label={`Conversation with ${
                          otherPerson?.first_name ?? "participant"
                        }`}
                        sx={{ width: '100%', p: 2, textAlign: 'left', transition: 'background-color 150ms', bgcolor: selectedConversation === conv.id ? 'action.selected' : 'transparent', '&:hover': { bgcolor: 'action.hover' }, border: 'none', cursor: 'pointer' }}
                        onClick={() => setSelectedConversation(conv.id)}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                          <Avatar sx={{ height: 40, width: 40 }}>
                            <AvatarFallback>
                              {otherPerson?.first_name?.[0]}
                              {otherPerson?.last_name?.[0]}
                            </AvatarFallback>
                          </Avatar>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                              <Box component="span" sx={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {otherPerson?.first_name}{" "}
                                {otherPerson?.last_name}
                              </Box>
                              {(conv.unread_count ?? 0) > 0 && (
                                <Badge variant="default" sx={{ ml: 1 }}>
                                  {conv.unread_count}
                                </Badge>
                              )}
                            </Box>
                            <Box sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.primary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {conv.subject_line}
                            </Box>
                            <Box sx={{ fontSize: '0.875rem', color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {conv.last_message?.message?.substring(0, 50) ||
                                "No messages yet"}
                            </Box>
                            <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                              {conv.last_message_at
                                ? formatDistanceToNow(
                                    new Date(conv.last_message_at),
                                    { addSuffix: true }
                                  )
                                : "No messages yet"}
                            </Box>
                          </Box>
                        </Box>
                      </Box>
                    );
                  })}
                  {filteredConversations?.length === 0 && (
                    <Box sx={{ p: 4, textAlign: 'center', color: 'text.secondary' }}>
                      <ChatIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                      <p>No conversations yet</p>
                      <Box component="p" sx={{ fontSize: '0.875rem' }}>
                        Start a new conversation to get started
                      </Box>
                    </Box>
                  )}
                </Box>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Message Thread */}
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

function MessageThread({ conversationId }: { conversationId: string }) {
  const { profile } = useAuth();
  const { data: messages, isLoading } = useConversationMessages(conversationId);
  const sendMessage = useSendMessage();
  const markMessagesRead = useMarkMessagesRead();
  const [newMessage, setNewMessage] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  // Mark messages as read when viewing
  useEffect(() => {
    if (conversationId) {
      markMessagesRead.mutate(conversationId);
    }
  }, [conversationId, markMessagesRead]);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (!newMessage.trim()) return;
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
                      <Box component="p" sx={{ fontSize: '0.875rem', whiteSpace: 'pre-wrap' }}>
                        {msg.message}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', mt: 0.5, color: isOwn ? 'primary.contrastText' : 'text.secondary', opacity: isOwn ? 0.7 : 1 }}>
                        {format(new Date(msg.created_at), "MMM d, h:mm a")}
                      </Box>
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
            disabled={sendMessage.isPending || !newMessage.trim()}
            sx={{ alignSelf: 'flex-end' }}
          >
            <SendIcon sx={{ height: 16, width: 16 }} />
          </Button>
        </Box>
      </Box>
    </Box>
  );
}
