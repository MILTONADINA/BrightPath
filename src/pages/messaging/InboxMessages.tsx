/**
 * Inbox Messages
 * View and manage inbox messages
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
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
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Message { id: string; subject?: string; content: string; sender_id?: string; is_read: boolean; created_at: string; sender?: { first_name?: string; last_name?: string }; recipient?: { first_name?: string; last_name?: string }; }

export default function InboxMessages() {
  const { t } = useTranslation('pages');
  const { data: inbox, isLoading: inboxLoading, error: inboxError } = useInbox();
  const { data: sent, isLoading: sentLoading, error: sentError } = useSentMessages();
  const { data: unreadCount, error: unreadCountError } = useUnreadNotificationCount();
  const markRead = useMarkMessageRead();
  const deleteMessage = useDeleteMessage();

  if (inboxLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  const typedInbox = (inbox || []) as Message[];
  const typedSent = (sent || []) as Message[];

  return (
    <div className="space-y-6">
      <PageHeader title="Messages" description="View and manage your messages" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Inbox</CardTitle>
            <InboxIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedInbox.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Unread</CardTitle>
            <MarkEmailReadIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{unreadCount || typedInbox.filter(m => !m.is_read).length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sent</CardTitle>
            <SendIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{typedSent.length}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="inbox" className="space-y-4">
        <TabsList>
          <TabsTrigger value="inbox"><InboxIcon className="h-4 w-4 mr-2" />Inbox</TabsTrigger>
          <TabsTrigger value="sent"><SendIcon className="h-4 w-4 mr-2" />Sent</TabsTrigger>
        </TabsList>

        <TabsContent value="inbox">
          <Card>
            <CardHeader><CardTitle>Inbox</CardTitle><CardDescription>{typedInbox.length} messages</CardDescription></CardHeader>
            <CardContent>
              {typedInbox.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>From</TableHead><TableHead>Subject</TableHead><TableHead>Date</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedInbox.map((msg) => (
                      <TableRow key={msg.id} className={!msg.is_read ? "bg-muted/50" : ""}>
                        <TableCell className="font-medium">{msg.sender ? `${msg.sender.first_name || ""} ${msg.sender.last_name || ""}`.trim() || "Unknown" : "Unknown"}</TableCell>
                        <TableCell>{msg.subject || msg.content?.substring(0, 50) || "No subject"}</TableCell>
                        <TableCell>{format(new Date(msg.created_at), "MMM d, yyyy")}</TableCell>
                        <TableCell className="text-center"><Badge variant={msg.is_read ? "secondary" : "default"}>{msg.is_read ? "Read" : "Unread"}</Badge></TableCell>
                        <TableCell className="text-right">
                          <div className="flex gap-2 justify-end">
                            {!msg.is_read && <Button size="sm" variant="ghost" onClick={() => markRead.mutate(msg.id)}><MarkEmailReadIcon className="h-4 w-4" /></Button>}
                            <Button size="sm" variant="ghost" onClick={() => deleteMessage.mutate(msg.id)}><DeleteIcon className="h-4 w-4 text-destructive" /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><InboxIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No messages</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sent">
          <Card>
            <CardHeader><CardTitle>Sent Messages</CardTitle><CardDescription>{typedSent.length} messages</CardDescription></CardHeader>
            <CardContent>
              {typedSent.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>To</TableHead><TableHead>Subject</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedSent.map((msg) => (
                      <TableRow key={msg.id}>
                        <TableCell className="font-medium">{msg.recipient ? `${msg.recipient.first_name || ""} ${msg.recipient.last_name || ""}`.trim() || "Unknown" : "Unknown"}</TableCell>
                        <TableCell>{msg.subject || msg.content?.substring(0, 50) || "No subject"}</TableCell>
                        <TableCell>{format(new Date(msg.created_at), "MMM d, yyyy")}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><SendIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No sent messages</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
