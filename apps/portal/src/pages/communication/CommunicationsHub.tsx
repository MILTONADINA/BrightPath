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

import Box from "@mui/material/Box";

const COMMUNICATION_WINDOW = 50;

interface Communication { id: string; type: string; subject?: string; body: string; status: string; created_at: string; sent_at?: string; _count?: { recipients: number; sent?: number; failed?: number }; }

export default function CommunicationsHub() {
  const { data: communications, isLoading, error, } = useCommunications(COMMUNICATION_WINDOW);

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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
  // INV-TRUTH-004 / INV-VERIFY-013: these values describe the capped newest-
  // first page, not all tenant communications, so every label names the window.
  const sent = typedCommunications.filter(c => c.status === "sent");
  const draft = typedCommunications.filter(c => c.status === "draft");
  const totalRecipients = typedCommunications.reduce((s, c) => s + (c._count?.recipients || 0), 0);

  const typeColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { announcement: "secondary", sms: "success", email: "secondary", push: "warning" };
  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { sent: "success", draft: "outline", pending: "warning", failed: "destructive" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Communications Hub" description="Send and manage school communications" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Messages loaded ({COMMUNICATION_WINDOW} maximum)</CardTitle>
            <MessageIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedCommunications.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sent ({COMMUNICATION_WINDOW} most recent communications)</CardTitle>
            <SendIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{sent.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Drafts ({COMMUNICATION_WINDOW} most recent communications)</CardTitle>
            <DraftsIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'gray.600' }}>{draft.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Recipients ({COMMUNICATION_WINDOW} most recent communications)</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{totalRecipients}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Communications</CardTitle><CardDescription>Showing {Math.min(typedCommunications.length, 30)} rows from {typedCommunications.length} loaded communications ({COMMUNICATION_WINDOW} maximum)</CardDescription></CardHeader>
        <CardContent>
          {typedCommunications.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Subject</TableHead><TableHead>Type</TableHead><TableHead sx={{ textAlign: 'center' }}>Recipients</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedCommunications.slice(0, 30).map((comm) => (
                  <TableRow key={comm.id}>
                    <TableCell>{format(new Date(comm.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell sx={{ fontWeight: 500, maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{comm.subject || comm.body.slice(0, 50)}</TableCell>
                    <TableCell><Badge variant={typeColors[comm.type] || "outline"}>{comm.type}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{comm._count?.recipients || 0}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[comm.status] || "outline"}>{comm.status}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><MessageIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No communications</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
