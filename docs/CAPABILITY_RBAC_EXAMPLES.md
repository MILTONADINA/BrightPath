# Capability-Based RBAC Examples

## Quick Reference

### Action Capabilities by Role

**Admin Actions:**
- `invite_users`, `assign_roles`, `create_classes`, `import_students`, `import_staff`, `configure_channels`, `manage_integrations`, `bulk_operations`

**Principal Actions:**
- `view_school_analytics`, `approve_assessments`, `release_grades`, `send_broadcast`, `view_reports`

**Finance Actions:**
- `create_fee_profiles`, `create_invoices`, `bulk_invoices`, `record_payments`, `reconcile_payments`, `run_aging_reports`, `export_finance_data`

**Teacher Actions:**
- `mark_attendance`, `create_assessments_own`, `enter_grades_own`, `upload_materials`, `message_own_students`, `message_own_parents`, `view_own_analytics`

**Exam Officer Actions:**
- `create_assessments`, `verify_completeness`, `mark_exam_verified`, `manage_exam_schedule`, `view_exam_reports`

**HOD Actions:**
- `verify_dept_grades`, `manage_dept_data`, `message_dept_staff`, `message_dept_students`

**Parent Actions:**
- `view_own_children`, `view_child_data`, `pay_child_fees`, `message_teacher`, `message_principal`, `update_contacts`

**Student Actions:**
- `view_grades`, `view_attendance`, `view_timetable`, `download_materials`, `view_fees`, `pay_fees_if_enabled`, `read_messages`

## Implementation Examples

### 1. Gating Action Buttons

```tsx
// Students page - Add Student button
import { useCapabilities } from "@/hooks/useCapabilities";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

export function StudentListHeader() {
  const { canPerformAction } = useCapabilities();

  return (
    <div className="flex justify-between items-center">
      <h1>Students</h1>
      <div className="flex gap-2">
        {canPerformAction("import_students") && (
          <Button variant="outline">
            <Upload className="mr-2 h-4 w-4" />
            Import CSV
          </Button>
        )}
        {canPerformAction("manage_students") && (
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Add Student
          </Button>
        )}
      </div>
    </div>
  );
}
```

### 2. Gating Dashboard Tiles

```tsx
// Dashboard page - Quick Actions
import { useCapabilities } from "@/hooks/useCapabilities";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function DashboardTiles() {
  const { canPerformAction } = useCapabilities();

  const tiles = [
    {
      title: "Mark Attendance",
      action: "mark_attendance",
      onClick: () => navigate("/attendance"),
      icon: Calendar,
    },
    {
      title: "Enter Grades",
      action: "enter_grades_own",
      onClick: () => navigate("/grades"),
      icon: BookOpen,
    },
    {
      title: "Create Invoice",
      action: "create_invoices",
      onClick: () => navigate("/invoices/new"),
      icon: FileText,
    },
  ];

  // Filter tiles based on capabilities
  const visibleTiles = tiles.filter(tile => canPerformAction(tile.action));

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {visibleTiles.map(tile => (
        <Card key={tile.title} className="cursor-pointer" onClick={tile.onClick}>
          <CardHeader>
            <tile.icon className="h-6 w-6" />
            <CardTitle>{tile.title}</CardTitle>
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}
```

### 3. Gating Page Sections with FeatureGate

```tsx
// Finance page - showing different sections based on capabilities
import { FeatureGate } from "@/components/ui/FeatureGate";

export function FinanceDashboard() {
  return (
    <div className="space-y-6">
      <FeatureGate action="view_financial_reports">
        <FinancialReportsSection />
      </FeatureGate>

      <FeatureGate action="create_invoices">
        <InvoiceManagementSection />
      </FeatureGate>

      <FeatureGate action="reconcile_payments">
        <ReconciliationSection />
      </FeatureGate>
    </div>
  );
}
```

### 4. Gating Tabs

```tsx
// Grades page - showing different tabs based on capabilities
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCapabilities } from "@/hooks/useCapabilities";

export function GradesPage() {
  const { canPerformAction } = useCapabilities();

  return (
    <Tabs defaultValue="view">
      <TabsList>
        <TabsTrigger value="view">View Grades</TabsTrigger>
        
        {canPerformAction("enter_grades_own") && (
          <TabsTrigger value="entry">Grade Entry</TabsTrigger>
        )}
        
        {canPerformAction("verify_dept_grades") && (
          <TabsTrigger value="verify">Verification</TabsTrigger>
        )}
        
        {canPerformAction("release_grades") && (
          <TabsTrigger value="release">Release</TabsTrigger>
        )}
      </TabsList>

      <TabsContent value="view">
        <GradesViewSection />
      </TabsContent>

      {canPerformAction("enter_grades_own") && (
        <TabsContent value="entry">
          <GradeEntrySection />
        </TabsContent>
      )}

      {canPerformAction("verify_dept_grades") && (
        <TabsContent value="verify">
          <GradeVerificationSection />
        </TabsContent>
      )}

      {canPerformAction("release_grades") && (
        <TabsContent value="release">
          <GradeReleaseSection />
        </TabsContent>
      )}
    </Tabs>
  );
}
```

### 5. Gating Context Menu Items

```tsx
// Student list - row actions menu
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCapabilities } from "@/hooks/useCapabilities";

export function StudentRowActions({ student }: { student: Student }) {
  const { canPerformAction } = useCapabilities();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon">
          <MoreVertical className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {canPerformAction("view_students") && (
          <DropdownMenuItem onClick={() => navigate(`/students/${student.id}`)}>
            View Details
          </DropdownMenuItem>
        )}
        
        {canPerformAction("manage_students") && (
          <>
            <DropdownMenuItem onClick={() => handleEdit(student)}>
              Edit
            </DropdownMenuItem>
            <DropdownMenuItem 
              onClick={() => handleDelete(student)}
              className="text-destructive"
            >
              Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
```

### 6. Gating Empty State CTAs

```tsx
// Empty state with conditional CTA
import { useCapabilities } from "@/hooks/useCapabilities";

export function EmptyStudentList() {
  const { canPerformAction } = useCapabilities();

  return (
    <div className="text-center py-12">
      <Users className="h-12 w-12 mx-auto text-muted-foreground" />
      <h3 className="mt-4 text-lg font-semibold">No students found</h3>
      <p className="mt-2 text-sm text-muted-foreground">
        {canPerformAction("manage_students")
          ? "Get started by adding your first student"
          : "Students will appear here once they are added by an administrator"}
      </p>
      
      {canPerformAction("manage_students") && (
        <div className="mt-6 flex gap-2 justify-center">
          <Button onClick={() => setAddDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Student
          </Button>
          
          {canPerformAction("import_students") && (
            <Button variant="outline" onClick={() => setImportDialogOpen(true)}>
              <Upload className="mr-2 h-4 w-4" />
              Import CSV
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
```

### 7. Route-Level Protection

```tsx
// App.tsx or routes configuration
import { RBACRoute } from "@/components/RBACRoute";

function App() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/auth" element={<AuthPage />} />
      
      {/* Protected routes with capability checks */}
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<Dashboard />} />
        
        {/* Admin-only routes */}
        <Route path="/user-management" element={
          <RBACRoute path="/user-management">
            <UserManagement />
          </RBACRoute>
        } />
        
        {/* Finance-only routes */}
        <Route path="/fees/profiles" element={
          <RBACRoute path="/fees/profiles">
            <FeeProfilesPage />
          </RBACRoute>
        } />
        
        {/* Teacher routes */}
        <Route path="/my-classes" element={
          <RBACRoute path="/my-classes">
            <MyClassesPage />
          </RBACRoute>
        } />
      </Route>
    </Routes>
  );
}
```

### 8. Conditional Data Fetching

```tsx
// Only fetch data if user has permission
import { useQuery } from "@tanstack/react-query";
import { useCapabilities } from "@/hooks/useCapabilities";

export function FinancialReportsPage() {
  const { canPerformAction } = useCapabilities();

  // Only fetch if user can view financial reports
  const { data: reports, isLoading } = useQuery({
    queryKey: ["financial-reports"],
    queryFn: fetchFinancialReports,
    enabled: canPerformAction("view_financial_reports"),
  });

  if (!canPerformAction("view_financial_reports")) {
    return null; // Component won't render due to route guard, but defensive
  }

  return (
    <div>
      {isLoading ? <LoadingSpinner /> : <ReportsTable data={reports} />}
    </div>
  );
}
```

## Testing Checklist

For each role, verify:

1. **Sidebar Navigation**: Only allowed items visible
2. **Dashboard Tiles**: Only relevant quick actions shown
3. **Action Buttons**: Add/Import/Export buttons hidden when not allowed
4. **Page Tabs**: Tabs filtered based on capabilities
5. **Context Menus**: Row actions filtered
6. **Empty States**: CTAs only shown when user can perform action
7. **Deep Links**: Forbidden URLs redirect with toast, no network calls
8. **Data Fetching**: No API calls for forbidden features

## Common Mistakes to Avoid

1. ❌ **Don't use direct role checks in components**
   ```tsx
   // Bad
   {hasRole("admin") && <Button>Add</Button>}
   ```
   
   ✅ **Use capability checks instead**
   ```tsx
   // Good
   {canPerformAction("manage_students") && <Button>Add</Button>}
   ```

2. ❌ **Don't render forbidden components with "Access Denied"**
   ```tsx
   // Bad
   return (
     <div>
       {canAccess ? <Content /> : <AccessDenied />}
     </div>
   );
   ```
   
   ✅ **Use route guards and don't render at all**
   ```tsx
   // Good - handled by RBACRoute
   if (!canAccessRoute(path)) {
     return null; // Route guard already redirected
   }
   return <Content />;
   ```

3. ❌ **Don't fetch data before checking capabilities**
   ```tsx
   // Bad
   const { data } = useQuery({
     queryKey: ["sensitive-data"],
     queryFn: fetchSensitiveData,
   });
   ```
   
   ✅ **Gate data fetching with enabled flag**
   ```tsx
   // Good
   const { data } = useQuery({
     queryKey: ["sensitive-data"],
     queryFn: fetchSensitiveData,
     enabled: canPerformAction("view_sensitive_data"),
   });
   ```

4. ❌ **Don't forget to filter navigation items**
   ```tsx
   // Bad
   const menuItems = getAllMenuItems();
   ```
   
   ✅ **Filter based on capabilities**
   ```tsx
   // Good
   const menuItems = getAllMenuItems().filter(item => 
     canAccessRoute(item.url)
   );
   ```
