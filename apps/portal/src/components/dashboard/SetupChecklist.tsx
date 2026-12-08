import { useState, useEffect } from 'react';
import { browserStore } from '@/lib/auth/durable-auth-storage';
import { onActivate } from '@/lib/a11y/activate';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Paper from '@mui/material/Paper';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import Checkbox from '@mui/material/Checkbox';
import CloseIcon from '@mui/icons-material/Close';
import SchoolIcon from '@mui/icons-material/School';
import GroupAddIcon from '@mui/icons-material/GroupAdd';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import PaymentIcon from '@mui/icons-material/Payment';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import ExtensionIcon from '@mui/icons-material/Extension';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import { isSetupDone, useSetupChecklistCompletion } from './SetupChecklist-completion';

interface ChecklistItem {
  id: string;
  label: string;
  description: string;
  href: string;
  icon: React.ElementType;
  optional?: boolean;
}

const CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: 'add_class',
    label: 'Add your first class',
    description: 'Create a class or grade section',
    href: '/admin/classes',
    icon: SchoolIcon,
  },
  {
    id: 'invite_teacher',
    label: 'Invite a teacher',
    description: 'Send an invite to your first staff member',
    href: '/staff?action=invite',
    icon: GroupAddIcon,
  },
  {
    id: 'add_students',
    label: 'Add students',
    description: 'Enroll students or import from CSV',
    href: '/students?action=new',
    icon: PersonAddIcon,
  },
  {
    id: 'setup_fees',
    label: 'Set up fee collection',
    description: 'Configure fee structures and payment methods',
    href: '/finance/fee-structures',
    icon: PaymentIcon,
  },
  {
    id: 'academic_year',
    label: 'Configure academic year',
    description: 'Set up terms, semesters, and calendar',
    href: '/admin/academic-years',
    icon: CalendarMonthIcon,
  },
  {
    id: 'integrations',
    label: 'Set up integrations',
    description: 'Connect SMS, payments, and other services',
    href: '/admin/integrations',
    icon: ExtensionIcon,
    optional: true,
  },
];

export function SetupChecklist() {
  const navigate = useNavigate();
  const [isDismissed, setIsDismissed] = useState(false);
  const { determine } = useSetupChecklistCompletion();

  // Load state from localStorage
  useEffect(() => {
    try {
      const dismissed = browserStore.getItem('setupChecklistDismissed');
      if (dismissed === 'true') {
        setIsDismissed(true);
      }
    } catch {
      // Ignore localStorage errors
    }
  }, []);

  if (isDismissed) {
    return null;
  }

  const determinable = CHECKLIST_ITEMS.filter((item) => determine(item.id) !== null);
  const completedCount = determinable.filter((item) => isSetupDone(determine(item.id))).length;
  const totalCount = determinable.length;
  const progress = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

  const handleDismiss = () => {
    setIsDismissed(true);
    try {
      browserStore.setItem('setupChecklistDismissed', 'true');
    } catch {
      // Ignore localStorage errors
    }
  };

  return (
    <Paper
      elevation={0}
      sx={{
        p: { xs: 2, sm: 3 },
        borderRadius: 2,
        border: '1px solid rgba(0,0,0,0.08)',
        bgcolor: 'background.paper',
      }}
    >
      {/* Header */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          mb: 2,
        }}
      >
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            Get Started
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {completedCount} of {totalCount} completed
          </Typography>
        </Box>
        <IconButton
          size="small"
          onClick={handleDismiss}
          aria-label="Dismiss setup checklist"
          sx={{ mt: -0.5, mr: -0.5 }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      {/* Progress Bar */}
      <LinearProgress
        variant={totalCount > 0 ? 'determinate' : 'indeterminate'}
        value={progress}
        aria-label="Setup progress"
        sx={{
          mb: 2,
          height: 6,
          borderRadius: 3,
          bgcolor: 'grey.200',
          '& .MuiLinearProgress-bar': { borderRadius: 3 },
        }}
      />

      {/* Checklist Items */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
        {CHECKLIST_ITEMS.map((item) => {
          const value = determine(item.id);
          const isCompleted = isSetupDone(value);
          const isIndeterminate = value === null;
          const Icon = item.icon;
          return (
            <Box
              key={item.id}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                p: 1,
                borderRadius: 1.5,
                cursor: 'pointer',
                transition: 'background-color 150ms',
                '&:hover': { bgcolor: 'action.hover' },
                opacity: isCompleted ? 0.6 : 1,
              }}
              onClick={() => {
                void navigate(item.href); /* void: router navigation does not reject unhandled */
              }}
              role="button"
              tabIndex={0}
              onKeyDown={onActivate(() => {
                void navigate(item.href); /* void: router navigation does not reject unhandled */
              })}
              aria-label={isIndeterminate ? `${item.label} — status not yet verified` : item.label}
            >
              <Checkbox
                checked={isCompleted}
                disabled={isIndeterminate}
                onChange={() => undefined}
                onClick={(e) => e.stopPropagation()}
                size="small"
                sx={{ p: 0.5 }}
                inputProps={{
                  'aria-label': `Completion status of "${item.label}" (read-only, derived from live data)`,
                }}
              />
              <Icon
                sx={{
                  fontSize: 20,
                  color: isCompleted ? 'text.disabled' : 'text.primary',
                  flexShrink: 0,
                }}
              />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography
                  variant="body2"
                  sx={{
                    fontWeight: 500,
                    textDecoration: isCompleted ? 'line-through' : 'none',
                    color: isCompleted ? 'text.disabled' : 'text.primary',
                  }}
                >
                  {item.label}
                  {item.optional && (
                    <Typography
                      component="span"
                      variant="caption"
                      sx={{ ml: 0.5, color: 'text.secondary', fontWeight: 400 }}
                    >
                      (optional)
                    </Typography>
                  )}
                  {isIndeterminate && (
                    <Typography
                      component="span"
                      variant="caption"
                      sx={{ ml: 0.5, color: 'text.secondary', fontWeight: 400 }}
                    >
                      (verifying…)
                    </Typography>
                  )}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    color: isCompleted ? 'text.disabled' : 'text.secondary',
                    display: { xs: 'none', sm: 'block' },
                  }}
                >
                  {item.description}
                </Typography>
              </Box>
            </Box>
          );
        })}
      </Box>

      {/* Footer actions */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          gap: 1,
          mt: 2,
          pt: 2,
          borderTop: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Button
          variant="outlined"
          size="small"
          startIcon={<AutoFixHighIcon />}
          onClick={() => {
            void navigate(
              '/onboarding/school-admin?guided=true'
            ); /* void: router navigation does not reject unhandled */
          }}
          sx={{ textTransform: 'none', fontWeight: 500, flex: 1 }}
        >
          Guided Setup
        </Button>
        <Button
          variant="text"
          size="small"
          onClick={handleDismiss}
          sx={{
            textTransform: 'none',
            color: 'text.secondary',
            fontWeight: 400,
          }}
        >
          I'll do this later
        </Button>
      </Box>
    </Paper>
  );
}
