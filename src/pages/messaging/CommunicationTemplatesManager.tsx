/**
 * Communication Templates Manager
 * Manage messaging templates and approvals
 */

import DescriptionIcon from "@mui/icons-material/Description";
import { ErrorState } from "@/components/shared/ErrorState";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PendingIcon from "@mui/icons-material/Pending";
import AddIcon from "@mui/icons-material/Add";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCommunicationTemplates } from "@/hooks/useCommunicationTemplates";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface Template { id: string; template_name: string; template_type?: string; subject_template?: string; requires_approval?: boolean; is_active?: boolean; created_at: string }
interface Approval { id: string; message_id?: string; reviewer_role?: string; status?: string; created_at: string }

export default function CommunicationTemplatesManager() {
  const { t } = useTranslation('pages');
  const { templates, pendingApprovals, isLoading, error } = useCommunicationTemplates();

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
  const typedTemplates = (templates || []) as Template[];
  const typedApprovals = (pendingApprovals || []) as Approval[];
  const active = typedTemplates.filter(t => t.is_active);
  const requiresApproval = typedTemplates.filter(t => t.requires_approval);

  const typeColors: Record<string, string> = { sms: "bg-blue-100 text-blue-800", email: "bg-purple-100 text-purple-800", whatsapp: "bg-green-100 text-green-800", notification: "bg-orange-100 text-orange-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Communication Templates" description="Manage messaging templates" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Templates</CardTitle>
            <DescriptionIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedTemplates.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{active.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Requires Approval</CardTitle>
            <PendingIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{requiresApproval.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending Approvals</CardTitle>
            <PendingIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedApprovals.length}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="templates" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="templates">Templates</TabsTrigger><TabsTrigger value="approvals">Approvals</TabsTrigger></TabsList>

        <TabsContent value="templates">
          <Card>
            <CardHeader><CardTitle>Templates</CardTitle><CardDescription>{typedTemplates.length} templates</CardDescription></CardHeader>
            <CardContent>
              {typedTemplates.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead>Subject</TableHead><TableHead sx={{ textAlign: 'center' }}>Approval</TableHead><TableHead sx={{ textAlign: 'center' }}>Active</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedTemplates.slice(0, 15).map((t) => (
                      <TableRow key={t.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{t.template_name}</TableCell>
                        <TableCell><Badge className={typeColors[t.template_type || ""] || ""}>{t.template_type || "generic"}</Badge></TableCell>
                        <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.subject_template || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge sx={t.requires_approval ? { bgcolor: 'warning.light', color: 'warning.dark' } : { bgcolor: 'grey.100', color: 'text.secondary' }}>{t.requires_approval ? "Yes" : "No"}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge sx={t.is_active ? { bgcolor: 'success.light', color: 'success.dark' } : { bgcolor: 'grey.100', color: 'text.secondary' }}>{t.is_active ? "Yes" : "No"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No templates</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="approvals">
          <Card>
            <CardHeader><CardTitle>Pending Approvals</CardTitle><CardDescription>{typedApprovals.length} pending</CardDescription></CardHeader>
            <CardContent>
              {typedApprovals.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Message ID</TableHead><TableHead>Reviewer Role</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedApprovals.slice(0, 15).map((a) => (
                      <TableRow key={a.id}>
                        <TableCell>{format(new Date(a.created_at), "MMM d, h:mm a")}</TableCell>
                        <TableCell sx={{ fontWeight: 500 }}>{a.message_id?.slice(0, 8) || "-"}...</TableCell>
                        <TableCell>{a.reviewer_role || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>{a.status || "pending"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><PendingIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No pending approvals</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
