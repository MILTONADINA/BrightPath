import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import InfoIcon from "@mui/icons-material/Info";
import SendIcon from "@mui/icons-material/Send";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import type { ImportedUser } from "./hooks/useBulkInvites";

interface ImportedStaffTableProps {
  importedStaff: ImportedUser[];
  selectedUsers: Set<string>;
  bulkChannel: 'email' | 'sms' | 'whatsapp';
  setBulkChannel: (channel: 'email' | 'sms' | 'whatsapp') => void;
  isSendingBulk: boolean;
  bulkProgress: number;
  isLoadingStaff: boolean;
  toggleUser: (userId: string) => void;
  toggleSelectAll: () => void;
  sendBulkInvites: () => void;
}

export function ImportedStaffTable({
  importedStaff,
  selectedUsers,
  bulkChannel,
  setBulkChannel,
  isSendingBulk,
  bulkProgress,
  isLoadingStaff,
  toggleUser,
  toggleSelectAll,
  sendBulkInvites,
}: ImportedStaffTableProps) {
  if (isLoadingStaff) {
    return (
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
            <CircularProgress sx={{ height: 32, width: 32, color: 'text.secondary' }} />
            <Box component="span" sx={{ ml: 1, color: 'text.secondary' }}>Loading imported staff...</Box>
          </Box>
        </CardContent>
      </Card>
    );
  }

  if (importedStaff.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Imported Staff Pending Invitations</CardTitle>
        <CardDescription>
          {importedStaff.length} staff members imported but not yet invited to the system
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Alert>
          <InfoIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            These staff were imported in Step 6 but don&apos;t have login credentials yet.
            Select staff below and send invitations via your preferred channel.
          </AlertDescription>
        </Alert>

        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Button variant="outline" size="sm" onClick={toggleSelectAll}>
            {selectedUsers.size === importedStaff.length ? "Deselect All" : "Select All"}
          </Button>
          <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            {selectedUsers.size} selected
          </Box>
        </Box>

        <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead sx={{ width: 48 }}>
                  <Checkbox
                    checked={selectedUsers.size === importedStaff.length && importedStaff.length > 0}
                    onCheckedChange={toggleSelectAll}
                  />
                </TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Role</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {importedStaff.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <Checkbox
                      checked={selectedUsers.has(user.id)}
                      onCheckedChange={() => toggleUser(user.id)}
                    />
                  </TableCell>
                  <TableCell sx={{ fontWeight: 500 }}>{user.full_name}</TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>{user.phone || "-"}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{user.role}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>

        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <Box sx={{ flex: 1 }}>
            <Label htmlFor="bulkChannel">Invitation Channel</Label>
            <Select value={bulkChannel} onValueChange={(v) => setBulkChannel(v as typeof bulkChannel)}>
              <SelectTrigger id="bulkChannel">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="email">Email</SelectItem>
                <SelectItem value="sms">SMS</SelectItem>
                <SelectItem value="whatsapp">WhatsApp</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ pt: 3 }}>
            <Button onClick={sendBulkInvites} disabled={selectedUsers.size === 0 || isSendingBulk}>
              {isSendingBulk ? (
                <>
                  <CircularProgress sx={{ mr: 1, height: 16, width: 16 }} />
                  Sending...
                </>
              ) : (
                <>
                  <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Send {selectedUsers.size} Invitations
                </>
              )}
            </Button>
          </Box>
        </Box>

        {isSendingBulk && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
              <span>Sending invitations...</span>
              <span>{Math.round(bulkProgress)}%</span>
            </Box>
            <Progress value={bulkProgress} />
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
