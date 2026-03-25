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
import Box from "@mui/material/Box";

interface Communication { id: string; type: string; subject?: string; body: string; status: string; created_at: string; sent_at?: string; recipient_count?: number; }

export default function CommunicationsHub() {
  const { t } = useTranslation('pages');
  const { data: communications, isLoading, error: communicationsError } = useCommunications(50);

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Communications Hub" description="Send and manage school communications" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Messages</CardTitle>
            <MessageIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedCommunications.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sent</CardTitle>
            <SendIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{sent.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Drafts</CardTitle>
            <DraftsIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'gray.600' }}>{draft.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Recipients</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{totalRecipients}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Communications</CardTitle><CardDescription>{typedCommunications.length} messages</CardDescription></CardHeader>
        <CardContent>
          {typedCommunications.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Subject</TableHead><TableHead>Type</TableHead><TableHead sx={{ textAlign: 'center' }}>Recipients</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedCommunications.slice(0, 30).map((comm) => (
                  <TableRow key={comm.id}>
                    <TableCell>{format(new Date(comm.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell sx={{ fontWeight: 500, maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{comm.subject || comm.body.slice(0, 50)}</TableCell>
                    <TableCell><Badge className={typeColors[comm.type] || ""}>{comm.type}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{comm.recipient_count || 0}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[comm.status] || ""}>{comm.status}</Badge></TableCell>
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
