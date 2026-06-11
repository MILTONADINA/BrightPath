/**
 * Inbox Messages
 * View and manage inbox messages
 */


import InboxIcon from "@mui/icons-material/Inbox";
import SendIcon from "@mui/icons-material/Send";
import MarkEmailReadIcon from "@mui/icons-material/MarkEmailRead";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useInbox, useSentMessages, useMarkMessageRead, useDeleteMessage, useUnreadNotificationCount } from "@/hooks/queries/useCommunication";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/common/EmptyState";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";

import Box from "@mui/material/Box";

interface Message { id: string; subject?: string; content: string; sender_id?: string; is_read: boolean; created_at: string; sender?: { first_name?: string; last_name?: string }; recipient?: { first_name?: string; last_name?: string }; }

export default function InboxMessages() {
  const navigate = useNavigate();
  const { data: inbox, isLoading: inboxLoading, isError: inboxError, refetch: refetchInbox } = useInbox();
  const { data: sent, isError: sentError, refetch: refetchSent } = useSentMessages();
  const { data: unreadCount, isError: unreadError } = useUnreadNotificationCount();
  const markRead = useMarkMessageRead();
  const deleteMessage = useDeleteMessage();

  if (inboxLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  const typedInbox = (inbox || []) as Message[];
  const typedSent = (sent || []) as Message[];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Messages" description="View and manage your messages" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Inbox</CardTitle>
            <InboxIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedInbox.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Unread</CardTitle>
            <MarkEmailReadIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{unreadError ? (inboxError ? "—" : typedInbox.filter(m => !m.is_read).length) : (unreadCount ?? typedInbox.filter(m => !m.is_read).length)}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sent</CardTitle>
            <SendIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedSent.length}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="inbox" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList>
          <TabsTrigger value="inbox"><InboxIcon sx={{ height: 16, width: 16, mr: 1 }} />Inbox</TabsTrigger>
          <TabsTrigger value="sent"><SendIcon sx={{ height: 16, width: 16, mr: 1 }} />Sent</TabsTrigger>
        </TabsList>

        <TabsContent value="inbox">
          <Card>
            <CardHeader><CardTitle>Inbox</CardTitle><CardDescription>{typedInbox.length} messages</CardDescription></CardHeader>
            <CardContent>
              {inboxError ? (
                <ErrorState title="Couldn't load your inbox" message="We couldn't load your messages. Please try again." retry={() => refetchInbox()} />
              ) : typedInbox.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>From</TableHead><TableHead>Subject</TableHead><TableHead>Date</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'right' }}>Actions</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedInbox.map((msg) => (
                      <TableRow key={msg.id} sx={!msg.is_read ? { bgcolor: 'action.hover' } : {}}>
                        <TableCell sx={{ fontWeight: 500 }}>{msg.sender ? `${msg.sender.first_name || ""} ${msg.sender.last_name || ""}`.trim() || "Unknown" : "Unknown"}</TableCell>
                        <TableCell>{msg.subject || msg.content?.substring(0, 50) || "No subject"}</TableCell>
                        <TableCell>{format(new Date(msg.created_at), "MMM d, yyyy")}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={msg.is_read ? "secondary" : "default"}>{msg.is_read ? "Read" : "Unread"}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'right' }}>
                          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                            {!msg.is_read && <Button aria-label="Mark as read" size="sm" variant="ghost" onClick={() => markRead.mutate(msg.id)}><MarkEmailReadIcon sx={{ height: 16, width: 16 }} /></Button>}
                            <Button aria-label="Delete" size="sm" variant="ghost" onClick={() => deleteMessage.mutate(msg.id)}><DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} /></Button>
                          </Box>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  icon={InboxIcon}
                  title="No messages"
                  description="Your inbox is empty. Start a conversation with a teacher, parent or colleague."
                  actionLabel="Compose message"
                  onAction={() => navigate("/communication")}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sent">
          <Card>
            <CardHeader><CardTitle>Sent Messages</CardTitle><CardDescription>{typedSent.length} messages</CardDescription></CardHeader>
            <CardContent>
              {sentError ? (
                <ErrorState title="Couldn't load sent messages" message="We couldn't load your sent messages. Please try again." retry={() => refetchSent()} />
              ) : typedSent.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>To</TableHead><TableHead>Subject</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedSent.map((msg) => (
                      <TableRow key={msg.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{msg.recipient ? `${msg.recipient.first_name || ""} ${msg.recipient.last_name || ""}`.trim() || "Unknown" : "Unknown"}</TableCell>
                        <TableCell>{msg.subject || msg.content?.substring(0, 50) || "No subject"}</TableCell>
                        <TableCell>{format(new Date(msg.created_at), "MMM d, yyyy")}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><SendIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No sent messages</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
