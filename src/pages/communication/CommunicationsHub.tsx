/**
 * Communications Hub
 * Send and manage school communications
 */

import MessageIcon from "@mui/icons-material/Message";
import { ErrorState } from "@/components/shared/ErrorState";
import SendIcon from "@mui/icons-material/Send";
import DraftsIcon from "@mui/icons-material/Drafts";
import PeopleIcon from "@mui/icons-material/People";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useCommunications } from "@/hooks/useCommunication";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Communication { id: string; type: string; subject?: string; body: string; status: string; created_at: string; sent_at?: string; recipient_count?: number; }

export default function CommunicationsHub() {
  const { t } = useTranslation('pages');
  const { data: communications, isLoading, error: communicationsError } = useCommunications(50);

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedCommunications = (communications || []) as Communication[];
  const sent = typedCommunications.filter(c => c.status === "sent");
  const draft = typedCommunications.filter(c => c.status === "draft");
  const totalRecipients = typedCommunications.reduce((s, c) => s + (c.recipient_count || 0), 0);

  const typeColors: Record<string, string> = { announcement: "bg-blue-100 text-blue-800", sms: "bg-green-100 text-green-800", email: "bg-purple-100 text-purple-800", push: "bg-orange-100 text-orange-800" };
  const statusColors: Record<string, string> = { sent: "bg-green-100 text-green-800", draft: "bg-gray-100 text-gray-800", pending: "bg-yellow-100 text-yellow-800", failed: "bg-red-100 text-red-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Communications Hub" description="Send and manage school communications" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Messages</CardTitle>
            <MessageIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedCommunications.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sent</CardTitle>
            <SendIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{sent.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Drafts</CardTitle>
            <DraftsIcon className="h-4 w-4 text-gray-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-gray-600">{draft.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Recipients</CardTitle>
            <PeopleIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{totalRecipients}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Communications</CardTitle><CardDescription>{typedCommunications.length} messages</CardDescription></CardHeader>
        <CardContent>
          {typedCommunications.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Subject</TableHead><TableHead>Type</TableHead><TableHead className="text-center">Recipients</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedCommunications.slice(0, 30).map((comm) => (
                  <TableRow key={comm.id}>
                    <TableCell>{format(new Date(comm.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell className="font-medium max-w-xs truncate">{comm.subject || comm.body.slice(0, 50)}</TableCell>
                    <TableCell><Badge className={typeColors[comm.type] || ""}>{comm.type}</Badge></TableCell>
                    <TableCell className="text-center">{comm.recipient_count || 0}</TableCell>
                    <TableCell className="text-center"><Badge className={statusColors[comm.status] || ""}>{comm.status}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><MessageIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No communications</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
