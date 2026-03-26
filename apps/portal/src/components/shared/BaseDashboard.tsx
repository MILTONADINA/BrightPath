import { ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { SvgIconComponent } from "@mui/icons-material";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DashboardSkeletonLoader } from "./SkeletonLoader";
import { ErrorState } from "./ErrorState";

interface StatCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon?: SvgIconComponent;
  trend?: {
    value: number;
    direction: "up" | "down";
    label?: string;
  };
  className?: string;
}

export function StatCard({ title, value, description, icon: Icon, trend, className = "" }: StatCardProps) {
  return (
    <Card className={className}>
      <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{title}</CardTitle>
        {Icon && <Icon sx={{ height: '1rem', width: '1rem', color: 'text.secondary' }} aria-hidden="true" />}
      </CardHeader>
      <CardContent>
        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{value}</Box>
        {description && (
          <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>{description}</Typography>
        )}
        {trend && (
          <Box sx={{
            fontSize: '0.75rem',
            display: 'flex',
            alignItems: 'center',
            gap: 0.5,
            mt: 1,
            color: trend.direction === 'up' ? 'success.main' : 'error.main',
          }}>
            <span>{trend.direction === 'up' ? '↑' : '↓'}</span>
            <span>{Math.abs(trend.value)}%</span>
            {trend.label && <Box component="span" sx={{ color: 'text.secondary' }}>· {trend.label}</Box>}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}

interface DashboardSection {
  title?: string;
  description?: string;
  children: ReactNode;
  action?: ReactNode;
}

export function DashboardSection({ title, description, children, action }: DashboardSection) {
  return (
    <Box sx={{ '& > * + *': { mt: 2 } }}>
      {(title || description || action) && (
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1, alignItems: { sm: 'center' }, justifyContent: { sm: 'space-between' } }}>
          <Box>
            {title && <Typography variant="h6" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>{title}</Typography>}
            {description && <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{description}</Typography>}
          </Box>
          {action && <Box>{action}</Box>}
        </Box>
      )}
      {children}
    </Box>
  );
}

interface BaseDashboardProps {
  title: string;
  description?: string;
  stats?: StatCardProps[];
  sections?: DashboardSection[];
  children?: ReactNode;
  isLoading?: boolean;
  error?: Error;
  onRetry?: () => void;
}

export function BaseDashboard({
  title,
  description,
  stats,
  sections,
  children,
  isLoading,
  error,
  onRetry,
}: BaseDashboardProps) {
  if (isLoading) {
    return <DashboardSkeletonLoader />;
  }

  if (error) {
    return <ErrorState error={error} retry={onRetry} />;
  }

  return (
    <Box sx={{ '& > * + *': { mt: 3 } }}>
      {/* Page Header */}
      <Box>
        <Typography variant="h4" sx={{ fontSize: '1.875rem', fontWeight: 700, letterSpacing: '-0.025em' }}>{title}</Typography>
        {description && (
          <Typography sx={{ color: 'text.secondary', mt: 1 }}>{description}</Typography>
        )}
      </Box>

      {/* Stats Grid */}
      {stats && stats.length > 0 && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' }, gap: 2 }}>
          {stats.map((stat) => (
            <StatCard key={stat.title} {...stat} />
          ))}
        </Box>
      )}

      {/* Dashboard Sections */}
      {sections && sections.length > 0 && (
        <Box sx={{ '& > * + *': { mt: 3 } }}>
          {sections.map((section, index) => (
            <DashboardSection
              key={section.title || index}
              title={section.title}
              description={section.description}
              action={section.action}
            >
              {section.children}
            </DashboardSection>
          ))}
        </Box>
      )}

      {/* Custom Content */}
      {children}
    </Box>
  );
}

// Role-specific dashboard wrappers for consistency
export function TeacherDashboardLayout({ children }: { children: ReactNode }) {
  return (
    <BaseDashboard
      title="Teacher Dashboard"
      description="Manage your classes, attendance, and assessments"
    >
      {children}
    </BaseDashboard>
  );
}

export function AdminDashboardLayout({ children }: { children: ReactNode }) {
  return (
    <BaseDashboard
      title="Admin Dashboard"
      description="Manage school operations and users"
    >
      {children}
    </BaseDashboard>
  );
}

export function PrincipalDashboardLayout({ children }: { children: ReactNode }) {
  return (
    <BaseDashboard
      title="Principal Dashboard"
      description="School overview and approvals"
    >
      {children}
    </BaseDashboard>
  );
}

export function FinanceDashboardLayout({ children }: { children: ReactNode }) {
  return (
    <BaseDashboard
      title="Finance Dashboard"
      description="Fee management and payment tracking"
    >
      {children}
    </BaseDashboard>
  );
}

export function HODDashboardLayout({ children }: { children: ReactNode }) {
  return (
    <BaseDashboard
      title="HOD Dashboard"
      description="Department management and grade verification"
    >
      {children}
    </BaseDashboard>
  );
}
