import { ReactNode } from "react";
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
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {Icon && <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {description && (
          <p className="text-xs text-muted-foreground mt-1">{description}</p>
        )}
        {trend && (
          <div className={`text-xs flex items-center gap-1 mt-2 ${
            trend.direction === 'up' ? 'text-success' : 'text-destructive'
          }`}>
            <span>{trend.direction === 'up' ? '↑' : '↓'}</span>
            <span>{Math.abs(trend.value)}%</span>
            {trend.label && <span className="text-muted-foreground">· {trend.label}</span>}
          </div>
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
    <div className="space-y-4">
      {(title || description || action) && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            {title && <h2 className="text-lg font-semibold">{title}</h2>}
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      {children}
    </div>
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
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {description && (
          <p className="text-muted-foreground mt-2">{description}</p>
        )}
      </div>

      {/* Stats Grid */}
      {stats && stats.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((stat) => (
            <StatCard key={stat.title} {...stat} />
          ))}
        </div>
      )}

      {/* Dashboard Sections */}
      {sections && sections.length > 0 && (
        <div className="space-y-6">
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
        </div>
      )}

      {/* Custom Content */}
      {children}
    </div>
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

