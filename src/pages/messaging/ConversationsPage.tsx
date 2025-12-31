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
    <div className="container mx-auto py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Messages</h1>
          <p className="text-muted-foreground">
            {isParent
              ? "Communicate with your child's teachers"
              : "Communicate with parents"}
          </p>
        </div>
        <div className="flex items-center gap-4">
          {unreadCount && unreadCount > 0 && (
            <Badge variant="destructive">{unreadCount} unread</Badge>
          )}
          <Dialog
            open={isNewConversationOpen}
            onOpenChange={setIsNewConversationOpen}
          >
            <DialogTrigger asChild>
              <Button>
                <AddIcon className="h-4 w-4 mr-2" />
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
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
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
                </div>
                <div className="grid gap-2">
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
                </div>
              </div>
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
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-[calc(100vh-200px)]">
        {/* Conversation List */}
        <Card className="md:col-span-1">
          <CardHeader className="pb-2">
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search conversations..."
                className="pl-10"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[calc(100vh-320px)]">
              {isLoading ? (
                <div className="p-4 text-center text-muted-foreground">
                  Loading...
                </div>
              ) : (
                <div className="divide-y">
                  {filteredConversations?.map((conv) => {
                    // Determine other participant based on role
                    const otherPerson = isParent ? conv.teacher : conv.parent;
                    return (
                      <button
                        key={conv.id}
                        aria-label={`Conversation with ${
                          otherPerson?.first_name ?? "participant"
                        }`}
                        className={`w-full p-4 text-left hover:bg-muted/50 transition-colors ${
                          selectedConversation === conv.id ? "bg-muted" : ""
                        }`}
                        onClick={() => setSelectedConversation(conv.id)}
                      >
                        <div className="flex items-start gap-3">
                          <Avatar className="h-10 w-10">
                            <AvatarFallback>
                              {otherPerson?.first_name?.[0]}
                              {otherPerson?.last_name?.[0]}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className="font-medium truncate">
                                {otherPerson?.first_name}{" "}
                                {otherPerson?.last_name}
                              </span>
                              {(conv.unread_count ?? 0) > 0 && (
                                <Badge variant="default" className="ml-2">
                                  {conv.unread_count}
                                </Badge>
                              )}
                            </div>
                            <div className="text-sm font-medium text-foreground truncate">
                              {conv.subject_line}
                            </div>
                            <div className="text-sm text-muted-foreground truncate">
                              {conv.last_message?.message?.substring(0, 50) ||
                                "No messages yet"}
                            </div>
                            <div className="text-xs text-muted-foreground mt-1">
                              {conv.last_message_at
                                ? formatDistanceToNow(
                                    new Date(conv.last_message_at),
                                    { addSuffix: true }
                                  )
                                : "No messages yet"}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                  {filteredConversations?.length === 0 && (
                    <div className="p-8 text-center text-muted-foreground">
                      <ChatIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                      <p>No conversations yet</p>
                      <p className="text-sm">
                        Start a new conversation to get started
                      </p>
                    </div>
                  )}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Message Thread */}
        <Card className="md:col-span-2">
          {selectedConversation ? (
            <MessageThread conversationId={selectedConversation} />
          ) : (
            <div className="h-full flex items-center justify-center text-muted-foreground">
              <div className="text-center">
                <ChatIcon className="h-16 w-16 mx-auto mb-4 opacity-50" />
                <p className="text-lg">Select a conversation</p>
                <p className="text-sm">
                  Choose from your conversations or start a new one
                </p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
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
    <div className="flex flex-col h-full">
      <CardHeader className="border-b">
        <CardTitle className="text-lg">Conversation</CardTitle>
      </CardHeader>
      <CardContent className="flex-1 p-0 overflow-hidden">
        <ScrollArea ref={scrollRef} className="h-[calc(100vh-420px)] p-4">
          {isLoading ? (
            <div className="text-center text-muted-foreground">
              Loading messages...
            </div>
          ) : (
            <div className="space-y-4">
              {messages?.map((msg) => {
                const isOwn = msg.sender_id === profile?.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex ${
                      isOwn ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[70%] rounded-lg p-3 ${
                        isOwn
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted"
                      }`}
                    >
                      <p className="text-sm whitespace-pre-wrap">
                        {msg.message}
                      </p>
                      <p
                        className={`text-xs mt-1 ${
                          isOwn
                            ? "text-primary-foreground/70"
                            : "text-muted-foreground"
                        }`}
                      >
                        {format(new Date(msg.created_at), "MMM d, h:mm a")}
                      </p>
                    </div>
                  </div>
                );
              })}
              {messages?.length === 0 && (
                <div className="text-center text-muted-foreground py-8">
                  No messages yet. Send the first message!
                </div>
              )}
            </div>
          )}
        </ScrollArea>
      </CardContent>
      <div className="p-4 border-t">
        <div className="flex gap-2">
          <Textarea
            placeholder="Type a message..."
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            className="min-h-[80px]"
          />
          <Button
            onClick={handleSend}
            disabled={sendMessage.isPending || !newMessage.trim()}
            className="self-end"
          >
            <SendIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
