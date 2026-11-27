import SearchIcon from "@mui/icons-material/Search";
import ChatIcon from "@mui/icons-material/Chat";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatDistanceToNow } from "date-fns";
import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";

interface Conversation {
  id: string;
  subject_line?: string;
  last_message_at?: string;
  unread_count?: number;
  last_message?: { message?: string };
  teacher?: { first_name?: string; last_name?: string };
  parent?: { first_name?: string; last_name?: string };
  counterpart?: { id: string; display_name: string };
}

interface ConversationListProps {
  conversations: Conversation[] | undefined;
  isLoading: boolean;
  isParent: boolean;
  searchTerm: string;
  onSearchChange: (value: string) => void;
  selectedConversation: string | null;
  onSelectConversation: (id: string) => void;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  onLoadMore?: () => void;
}

export function ConversationList({
  conversations,
  isLoading,
  searchTerm,
  onSearchChange,
  selectedConversation,
  onSelectConversation,
  hasMore,
  isLoadingMore,
  onLoadMore,
}: ConversationListProps) {
  const filteredConversations = conversations?.filter((conv) => {
    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    const otherPerson = conv.counterpart;
    return (
      conv.subject_line?.toLowerCase().includes(search) ||
      otherPerson?.display_name?.toLowerCase().includes(search)
    );
  });

  return (
    <Card sx={{ gridColumn: { md: 'span 1' } }}>
      <CardHeader sx={{ pb: 1 }}>
        <Box sx={{ position: 'relative' }}>
          <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
          <Input
            placeholder="Search conversations..."
            sx={{ pl: 5 }}
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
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
                const otherPerson = conv.counterpart;
                return (
                  <Box
                    component="button"
                    key={conv.id}
                    aria-label={`Conversation with ${
                      otherPerson?.display_name ?? "participant"
                    }`}
                    sx={{ width: '100%', p: 2, textAlign: 'left', transition: 'background-color 150ms', bgcolor: selectedConversation === conv.id ? 'action.selected' : 'transparent', '&:hover': { bgcolor: 'action.hover' }, border: 'none', cursor: 'pointer' }}
                    onClick={() => onSelectConversation(conv.id)}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                      <Avatar sx={{ height: 40, width: 40 }}>
                        <AvatarFallback>
                          {otherPerson?.display_name?.[0]}
                        </AvatarFallback>
                      </Avatar>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Box component="span" sx={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {otherPerson?.display_name || 'Participant unavailable'}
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
              {hasMore && !searchTerm && (
                <Box sx={{ p: 2, display: 'flex', justifyContent: 'center' }}>
                  <Button
                    variant="outline"
                    onClick={onLoadMore}
                    disabled={isLoadingMore}
                  >
                    {isLoadingMore ? "Loading…" : "Load older conversations"}
                  </Button>
                </Box>
              )}
            </Box>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
