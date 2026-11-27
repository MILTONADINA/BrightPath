import React from 'react';
import { Card } from '@/components/ui/card';
import EditIcon from '@mui/icons-material/Edit';
import MailIcon from '@mui/icons-material/Mail';
import PhoneIcon from '@mui/icons-material/Phone';
import SecurityIcon from '@mui/icons-material/Security';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useNavigate } from 'react-router-dom';
import { Box } from '@mui/material';

interface StaffCardProps {
  member: {
    id: string;
    user_id: string;
    organization_id?: string;
    full_name: string;
    username?: string | null;
    email?: string | null;
    phone?: string | null;
    roles: string[];
    isPending?: boolean;
  };
  onManageRoles?: (userId: string, organizationId?: string) => void;
}

export const StaffCard = React.memo(function StaffCard({
  member,
  onManageRoles,
}: StaffCardProps) {
  const navigate = useNavigate();

  return (
    <Card
      sx={{
        p: { sm: 2.5 },
        transition: 'box-shadow 150ms',
        '&:hover': { boxShadow: 4 },
      }}
    >
      <Box
        sx={{
          display: { sm: 'flex' },
          flexDirection: { sm: 'column' },
          gap: { sm: 2 },
        }}
      >
        {/* Header */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
          }}
        >
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Box
              sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}
            >
              <Box
                component="h3"
                sx={{
                  fontWeight: 600,
                  fontSize: { sm: '1.125rem' },
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {member.full_name}
              </Box>
              {member.isPending && (
                <Badge
                  variant="outline"
                  sx={{
                    bgcolor: 'warning.light',
                    color: 'warning.main',
                    fontSize: '0.75rem',
                    borderColor: 'warning.light',
                  }}
                >
                  Pending
                </Badge>
              )}
            </Box>
            {member.username && (
              <Box
                component="p"
                sx={{
                  fontSize: '0.875rem',
                  color: 'text.secondary',
                  fontFamily: 'monospace',
                }}
              >
                @{member.username}
              </Box>
            )}
          </Box>
        </Box>

        {/* Contact Info */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {member.email && (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                fontSize: '0.875rem',
              }}
            >
              <MailIcon
                sx={{
                  height: 16,
                  width: 16,
                  color: 'text.secondary',
                  flexShrink: 0,
                }}
              />
              <Box component="a"
                href={`mailto:${member.email}`}
                sx={{
                  color: 'primary.main',
                  touchAction: 'manipulation',
                  minHeight: '44px',
                  '&:hover': { textDecoration: 'underline' },
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  display: 'flex',
                  alignItems: 'center',
                }}
                onClick={(e) => e.stopPropagation()}
              >
                {member.email}
              </Box>
            </Box>
          )}
          {member.phone && (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                fontSize: '0.875rem',
              }}
            >
              <PhoneIcon
                sx={{
                  height: 16,
                  width: 16,
                  color: 'text.secondary',
                  flexShrink: 0,
                }}
              />
              <Box component="a"
                href={`tel:${member.phone}`}
                sx={{
                  color: 'primary.main',
                  touchAction: 'manipulation',
                  minHeight: '44px',
                  '&:hover': { textDecoration: 'underline' },
                  display: 'flex',
                  alignItems: 'center',
                }}
                onClick={(e) => e.stopPropagation()}
              >
                {member.phone}
              </Box>
            </Box>
          )}
        </Box>

        {/* Roles */}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
          {member.roles.map((role) => (
            <Badge key={role} variant="secondary" sx={{ fontSize: '0.75rem' }}>
              {role.replace('_', ' ')}
            </Badge>
          ))}
        </Box>

        {/* Actions */}
        <Box
          sx={{
            display: 'flex',
            gap: 1,
            pt: 1,
            borderTop: 1,
            borderColor: 'divider',
          }}
        >
          {onManageRoles && !member.isPending && (
            <Button
              size="sm"
              variant="outline"
              sx={{ flex: 1, minHeight: '44px', touchAction: 'manipulation' }}
              onClick={() =>
                member.organization_id
                  ? onManageRoles(member.user_id, member.organization_id)
                  : onManageRoles(member.user_id)
              }
            >
              <SecurityIcon sx={{ height: 16, width: 16, mr: { sm: 1 } }} />
              <Box component="span" sx={{ display: { sm: 'inline' } }}>
                Roles
              </Box>
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            sx={{ flex: 1, minHeight: '44px', touchAction: 'manipulation' }}
            onClick={() => { void navigate(`/staff/${member.id}`); /* navigate result is handled by the router */ }}
            disabled={member.isPending}
          >
            <VisibilityIcon sx={{ height: 16, width: 16, mr: { sm: 1 } }} />
            <Box component="span" sx={{ display: { sm: 'inline' } }}>
              View
            </Box>
          </Button>
          <Button
            size="sm"
            variant="outline"
            sx={{ flex: 1, minHeight: '44px', touchAction: 'manipulation' }}
            onClick={() => { void navigate(`/staff/${member.id}/edit`); /* navigate result is handled by the router */ }}
            disabled={member.isPending}
          >
            <EditIcon sx={{ height: 16, width: 16, mr: { sm: 1 } }} />
            <Box component="span" sx={{ display: { sm: 'inline' } }}>
              Edit
            </Box>
          </Button>
        </Box>
      </Box>
    </Card>
  );
});
