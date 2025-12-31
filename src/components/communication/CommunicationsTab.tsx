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
import { useCommunications, useSendCommunication, getCommunicationIcon, getCommunicationColor, CommunicationWithDetails } from "@/hooks/useCommunication";
import { CreateCommunicationDialog } from "./CommunicationDialog";
import { formatDistanceToNow } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";

export function CommunicationsTab() {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [viewingCommunication, setViewingCommunication] = useState<CommunicationWithDetails | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });
  const queryClient = useQueryClient();

  const { data: communications, isLoading } = useCommunications(50);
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
      const { error } = await supabase
        .from('notifications')
        .delete()
        .eq('id', deleteConfirmation.id);

      if (error) throw error;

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
        <CardHeader className="p-6 sm:p-5 md:p-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-3">
            <CardTitle className="text-2xl sm:text-xl md:text-lg">Communications</CardTitle>
            <Button onClick={() => setIsCreateDialogOpen(true)} className="w-full sm:w-auto min-h-[56px] sm:min-h-[48px] md:min-h-[40px] text-lg sm:text-base md:text-sm touch-manipulation">
              <AddIcon className="mr-3 sm:mr-2 h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4" />
              New Communication
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div>Loading communications...</div>
          ) : !communications || communications.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed rounded-lg">
              <ChatIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground mb-4">
                No communications found. Create your first communication to get started.
              </p>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <AddIcon className="mr-2 h-4 w-4" />
                Create Communication
              </Button>
            </div>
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
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {communications.map((communication) => (
                  <TableRow key={communication.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="text-lg">
                          {getCommunicationIcon(communication.type)}
                        </span>
                        <span className={`text-sm font-medium ${getCommunicationColor(communication.type)}`}>
                          {communication.type.toUpperCase()}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">
                      {communication.subject || "No subject"}
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <div className="text-sm">
                          {communication._count?.recipients || 0} total
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {communication._count?.sent || 0} sent, {communication._count?.failed || 0} failed
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(communication.status)}
                    </TableCell>
                    <TableCell>
                      {communication.sent_at ? (
                        <div className="text-sm">
                          {formatDistanceToNow(new Date(communication.sent_at), { addSuffix: true })}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">Not sent</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        {formatDistanceToNow(new Date(communication.created_at), { addSuffix: true })}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setViewingCommunication(communication)}
                        >
                          <VisibilityIcon className="h-4 w-4" />
                        </Button>
                        {communication.status === "draft" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleSend(communication.id)}
                            disabled={sendMutation.isPending}
                          >
                            <SendIcon className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteClick(communication.id)}
                          aria-label={`Delete communication ${communication.id}`}
                        >
                          <DeleteIcon className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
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
