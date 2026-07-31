import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import MailIcon from "@mui/icons-material/Mail";
import PhoneIcon from "@mui/icons-material/Phone";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { Staff } from "@/lib/api/staff";
import { Box } from "@mui/material";

interface StaffDirectoryRowProps {
  member: Staff;
  onEdit: (staff: Staff) => void;
  onDelete: (id: string) => void;
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function StaffDirectoryRow({ member, onEdit, onDelete }: StaffDirectoryRowProps) {
  const fullName = member.profiles?.full_name?.trim()
    || [member.users?.first_name, member.users?.last_name].filter(Boolean).join(" ")
    || member.staff_number;
  const email = member.profiles?.email || member.users?.email;
  const phone = member.phone || member.users?.phone;

  return (
    <TableRow>
      <TableCell>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Avatar sx={{ height: 40, width: 40 }}>
            <AvatarFallback>
              {getInitials(fullName || "N/A")}
            </AvatarFallback>
          </Avatar>
          <div>
            <Box component="p" sx={{ fontWeight: 500 }}>{fullName || "N/A"}</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              ID: {member.staff_number || "N/A"}
            </Box>
          </div>
        </Box>
      </TableCell>
      <TableCell>
        {member.designation ? (
          <Badge variant="default" sx={{ textTransform: 'capitalize' }}>
            {member.designation.replace(/_/g, " ")}
          </Badge>
        ) : (
          <Box component="span" sx={{ color: 'text.secondary' }}>—</Box>
        )}
      </TableCell>
      <TableCell>
        {member.employee_type ? (
          <Badge variant="outline" sx={{ textTransform: 'capitalize' }}>
            {member.employee_type}
          </Badge>
        ) : (
          <Box component="span" sx={{ color: 'text.secondary' }}>—</Box>
        )}
      </TableCell>
      <TableCell>
        {member.department || "N/A"}
      </TableCell>
      <TableCell>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem' }}>
            <MailIcon sx={{ height: 12, width: 12 }} />
            {email || "N/A"}
          </Box>
          {phone && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
              <PhoneIcon sx={{ height: 12, width: 12 }} />
              {phone}
            </Box>
          )}
        </Box>
      </TableCell>
      <TableCell sx={{ textAlign: 'right' }}>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onEdit(member)}
            aria-label="Edit staff member"
          >
            <EditIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onDelete(member.id)}
            aria-label="Delete staff member"
          >
            <DeleteIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
          </Button>
        </Box>
      </TableCell>
    </TableRow>
  );
}
