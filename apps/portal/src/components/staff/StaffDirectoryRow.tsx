import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import MailIcon from "@mui/icons-material/Mail";
import PhoneIcon from "@mui/icons-material/Phone";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { StaffMember } from "@/types/common";
import { Box } from "@mui/material";

interface StaffDirectoryRowProps {
  member: StaffMember;
  onEdit: (staff: StaffMember) => void;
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
  return (
    <TableRow>
      <TableCell>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Avatar sx={{ height: 40, width: 40 }}>
            <AvatarFallback>
              {getInitials(member.profiles?.full_name || "N/A")}
            </AvatarFallback>
          </Avatar>
          <div>
            <Box component="p" sx={{ fontWeight: 500 }}>{member.profiles?.full_name || "N/A"}</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              ID: {member.employee_number}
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
        {member.departments && member.departments.length > 0
          ? member.departments.map(d => d.department_name).join(", ")
          : "N/A"}
      </TableCell>
      <TableCell>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem' }}>
            <MailIcon sx={{ height: 12, width: 12 }} />
            {member.profiles?.email || "N/A"}
          </Box>
          {member.profiles?.phone && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
              <PhoneIcon sx={{ height: 12, width: 12 }} />
              {member.profiles.phone}
            </Box>
          )}
        </Box>
      </TableCell>
      <TableCell>
        <Badge variant="outline">
          {member._count?.timetable_entries || 0} classes
        </Badge>
      </TableCell>
      <TableCell>
        <Badge variant="outline">
          {member._count?.timetable_entries || 0} periods
        </Badge>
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
