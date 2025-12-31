import { Card } from "@/components/ui/card";
import EditIcon from "@mui/icons-material/Edit";
import MailIcon from "@mui/icons-material/Mail";
import PhoneIcon from "@mui/icons-material/Phone";
import SecurityIcon from "@mui/icons-material/Security";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";

interface StaffCardProps {
  member: {
    id: string;
    full_name: string;
    username?: string | null;
    email?: string | null;
    phone?: string | null;
    roles: string[];
    isPending?: boolean;
    temp_password?: string | null;
  };
  onManageRoles?: (id: string) => void;
}

export function StaffCard({ member, onManageRoles }: StaffCardProps) {
  const navigate = useNavigate();

  return (
    <Card className="p-4 sm:p-5 hover:shadow-md transition-shadow">
      <div className="space-y-3 sm:space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-semibold text-base sm:text-lg truncate">
                {member.full_name}
              </h3>
              {member.isPending && (
                <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200 text-xs">
                  Pending
                </Badge>
              )}
            </div>
            {member.username && (
              <p className="text-sm text-muted-foreground font-mono">
                @{member.username}
              </p>
            )}
          </div>
        </div>

        {/* Contact Info */}
        <div className="space-y-2">
          {member.email && (
            <div className="flex items-center gap-2 text-sm">
              <MailIcon className="h-4 w-4 text-muted-foreground shrink-0" />
              <a
                href={`mailto:${member.email}`}
                className="text-primary hover:underline truncate touch-manipulation min-h-[44px] flex items-center"
                onClick={(e) => e.stopPropagation()}
              >
                {member.email}
              </a>
            </div>
          )}
          {member.phone && (
            <div className="flex items-center gap-2 text-sm">
              <PhoneIcon className="h-4 w-4 text-muted-foreground shrink-0" />
              <a
                href={`tel:${member.phone}`}
                className="text-primary hover:underline touch-manipulation min-h-[44px] flex items-center"
                onClick={(e) => e.stopPropagation()}
              >
                {member.phone}
              </a>
            </div>
          )}
        </div>

        {/* Roles */}
        <div className="flex flex-wrap gap-1.5">
          {member.roles.map((role) => (
            <Badge key={role} variant="secondary" className="text-xs">
              {role.replace("_", " ")}
            </Badge>
          ))}
        </div>

        {/* Temp Password */}
        {member.isPending && member.temp_password && (
          <div className="flex items-center gap-2 p-2 bg-muted rounded text-xs">
            <code className="flex-1 font-mono">{member.temp_password}</code>
            <Button
              size="sm"
              variant="ghost"
              className="h-6 w-6 p-0"
              onClick={() => {
                navigator.clipboard.writeText(member.temp_password as string);
              }}
              aria-label="Copy password"
            >
              📋
            </Button>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2 pt-2 border-t">
          {onManageRoles && !member.isPending && (
            <Button
              size="sm"
              variant="outline"
              className="flex-1 min-h-[44px] touch-manipulation"
              onClick={() => onManageRoles(member.id)}
            >
              <SecurityIcon className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Roles</span>
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            className="flex-1 min-h-[44px] touch-manipulation"
            onClick={() => navigate(`/staff/${member.id}`)}
            disabled={member.isPending}
          >
            <VisibilityIcon className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">View</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="flex-1 min-h-[44px] touch-manipulation"
            onClick={() => navigate(`/staff/${member.id}/edit`)}
            disabled={member.isPending}
          >
            <EditIcon className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Edit</span>
          </Button>
        </div>
      </div>
    </Card>
  );
}

