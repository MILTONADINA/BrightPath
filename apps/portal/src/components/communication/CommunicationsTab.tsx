import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import ChatIcon from "@mui/icons-material/Chat";
import DeleteIcon from "@mui/icons-material/Delete";
import SendIcon from "@mui/icons-material/Send";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useSendCommunication, getCommunicationIcon, getCommunicationColor, CommunicationWithDetails } from "@/hooks/useCommunication";
import { CreateCommunicationDialog } from "./CommunicationDialog";
import { formatDistanceToNow } from "date-fns";
import { deleteCommunication } from "@/lib/api/notifications";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Box } from "@mui/material";
import { useCommunicationPages } from "@/hooks/useCommunicationPages";
import { ErrorState } from '@/components/shared/ErrorState';

export function CommunicationsTab() {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [viewingCommunication, setViewingCommunication] = useState<CommunicationWithDetails | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });
  const queryClient = useQueryClient();

  const {
    data,
    isLoading,
    error,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useCommunicationPages(50);
  const communications = data?.pages.flatMap((page) => page.data) ?? [];
  const sendMutation = useSendCommunication();

  const handleSend = async (id: string) => {
    await sendMutation.mutateAsync(id);
  };

  const handleDeleteClick = (id: string) => {
    setDeleteConfirmation({ open: true, id });
  };

  const confirmDelete = async () => {
    if (!deleteConfirmation.id) return;

    try {
      await deleteCommunication(deleteConfirmation.id);

      toast.success("Communication deleted successfully");
      queryClient.invalidateQueries({ queryKey: ["communications"] });
    } catch (error) {
      import('@/lib/production-logger').then(({ prodConsole }) => {
        prodConsole.error('Failed to delete communication:', error);
      });
      toast.error("Failed to delete communication");
    }
  };

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { variant: "default" | "secondary" | "destructive" | "outline"; label: string }> = {
      draft: { variant: "outline", label: "Draft" },
      sending: { variant: "secondary", label: "Sending" },
      sent: { variant: "default", label: "Sent" },
      failed: { variant: "destructive", label: "Failed" },
    };

    const statusInfo = statusMap[status] || { variant: "outline" as const, label: status };
    return <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>;
  };

  return (
    <>
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: { sm: 1.5 } }}>
            <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Communications</CardTitle>
            <Button onClick={() => setIsCreateDialogOpen(true)} sx={{ width: { sm: 'auto' }, minHeight: { md: '40px' }, fontSize: { md: '0.875rem' } }}>
              <AddIcon sx={{ mr: { sm: 1 }, height: { md: 16 }, width: { md: 16 } }} />
              New Communication
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div>Loading communications...</div>
          ) : error ? (
            <ErrorState error={error} title="Communications unavailable" retry={() => void refetch()} />
          ) : !communications || communications.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6, borderRadius: 2, border: '2px dashed', borderColor: 'divider' }}>
              <ChatIcon sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }} />
              <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>
                No communications found. Create your first communication to get started.
              </Box>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Create Communication
              </Button>
            </Box>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Recipients</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Sent</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {communications.map((communication) => (
                  <TableRow key={communication.id}>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box component="span" sx={{ fontSize: '1.125rem' }}>
                          {getCommunicationIcon(communication.type)}
                        </Box>
                        <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500, color: getCommunicationColor(communication.type) }}>
                          {communication.type.toUpperCase()}
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>
                      {communication.subject || "No subject"}
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                        <Box sx={{ fontSize: '0.875rem' }}>
                          {communication._count?.recipients || 0} total
                        </Box>
                        <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {communication._count?.sent || 0} sent, {communication._count?.failed || 0} failed
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(communication.status)}
                    </TableCell>
                    <TableCell>
                      {communication.sent_at ? (
                        <Box sx={{ fontSize: '0.875rem' }}>
                          {formatDistanceToNow(new Date(communication.sent_at), { addSuffix: true })}
                        </Box>
                      ) : (
                        <Box component="span" sx={{ color: 'text.secondary' }}>Not sent</Box>
                      )}
                    </TableCell>
                    <TableCell>
                      <Box sx={{ fontSize: '0.875rem' }}>
                        {formatDistanceToNow(new Date(communication.created_at), { addSuffix: true })}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setViewingCommunication(communication)}
                          aria-label="View"
                        >
                          <VisibilityIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                        {communication.status === "draft" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleSend(communication.id)}
                            disabled={sendMutation.isPending}
                            aria-label="Send"
                          >
                            <SendIcon sx={{ height: 16, width: 16 }} />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteClick(communication.id)}
                          aria-label={`Delete communication ${communication.id}`}
                        >
                          <DeleteIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {hasNextPage && (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
              <Button
                variant="outline"
                onClick={() => void fetchNextPage()}
                disabled={isFetchingNextPage}
              >
                {isFetchingNextPage ? "Loading…" : "Load older communications"}
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>

      <CreateCommunicationDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
      />

      {viewingCommunication && (
        <CreateCommunicationDialog
          open={!!viewingCommunication}
          onOpenChange={(open) => !open && setViewingCommunication(null)}
          communication={viewingCommunication}
          isViewOnly={true}
        />
      )}

      <ConfirmationDialog
        open={deleteConfirmation.open}
        onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
        title="Delete Communication"
        description="Are you sure you want to delete this communication? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={confirmDelete}
      />
    </>
  );
}
