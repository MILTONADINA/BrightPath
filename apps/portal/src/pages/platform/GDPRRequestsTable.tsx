/**
 * GDPR Requests Table
 * Displays data requests with approve/reject/complete actions
 */

import DownloadIcon from "@mui/icons-material/Download";
import DeleteIcon from "@mui/icons-material/Delete";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";
import Box from "@mui/material/Box";

interface DataRequest {
  id: string;
  type: "export" | "deletion" | "access";
  tenant_id: string;
  tenant_name: string;
  requester_email: string;
  status: "pending" | "processing" | "completed" | "rejected";
  created_at: string;
  completed_at?: string;
  download_url?: string;
  notes?: string;
}

interface GDPRRequestsTableProps {
  requests: DataRequest[] | undefined;
  onProcess: (id: string, action: "approve" | "reject" | "complete") => void;
  onConfirmDelete: (request: DataRequest) => void;
}

export function GDPRRequestsTable({ requests, onProcess, onConfirmDelete }: GDPRRequestsTableProps) {
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed": return <Badge variant="default">Completed</Badge>;
      case "processing": return <Badge sx={{ bgcolor: 'primary.light', color: 'primary.main' }}>Processing</Badge>;
      case "pending": return <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>Pending</Badge>;
      case "rejected": return <Badge variant="destructive">Rejected</Badge>;
      default: return null;
    }
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case "export": return <Badge variant="outline">Data Export</Badge>;
      case "deletion": return <Badge variant="destructive">Deletion</Badge>;
      case "access": return <Badge variant="secondary">Access Request</Badge>;
      default: return null;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Data Requests</CardTitle>
      </CardHeader>
      <Box sx={{ px: 3, pb: 3 }}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Type</TableHead>
              <TableHead>Tenant</TableHead>
              <TableHead>Requester</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests?.map((request) => (
              <TableRow key={request.id}>
                <TableCell>{getTypeBadge(request.type)}</TableCell>
                <TableCell sx={{ fontWeight: 500 }}>{request.tenant_name}</TableCell>
                <TableCell>{request.requester_email}</TableCell>
                <TableCell>{getStatusBadge(request.status)}</TableCell>
                <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {formatDistanceToNow(new Date(request.created_at), { addSuffix: true })}
                </TableCell>
                <TableCell sx={{ textAlign: 'right' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                    {request.status === "pending" && (
                      <>
                        <Button variant="outline" size="sm" onClick={() => onProcess(request.id, "approve")}>
                          Approve
                        </Button>
                        <Button variant="destructive" size="sm" onClick={() => onProcess(request.id, "reject")}>
                          Reject
                        </Button>
                      </>
                    )}
                    {request.status === "processing" && (
                      <Button
                        variant="default"
                        size="sm"
                        onClick={() => {
                          if (request.type === "deletion") {
                            onConfirmDelete(request);
                          } else {
                            onProcess(request.id, "complete");
                          }
                        }}
                      >
                        {request.type === "deletion" ? <DeleteIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> : <DownloadIcon sx={{ height: 16, width: 16, mr: 0.5 }} />}
                        Complete
                      </Button>
                    )}
                    {request.status === "completed" && request.download_url && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => window.open(request.download_url, "_blank", "noopener,noreferrer")}
                      >
                        <DownloadIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                        Download
                      </Button>
                    )}
                  </Box>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Card>
  );
}
