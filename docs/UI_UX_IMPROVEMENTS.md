# UI/UX Improvements Implementation Guide

## ✅ P0 Components Created

### 1. Navigation & Wayfinding
- ✅ `src/components/layout/Breadcrumbs.tsx` - Role-aware breadcrumbs
- ✅ `src/components/layout/PageHeader.tsx` - Consistent page headers with title/subtitle/actions
- ✅ `src/components/navigation/CommandMenu.tsx` - Global search (Cmd/Ctrl+K)

### 2. Empty & Loading States
- ✅ `src/components/states/EmptyState.tsx` - Smart empty states with actions
- ✅ `src/components/skeleton/TableSkeleton.tsx` - Table loading state
- ✅ `src/components/skeleton/CardSkeleton.tsx` - Card loading state
- ✅ `src/components/skeleton/FormSkeleton.tsx` - Form loading state

### 3. Formatting Utilities
- ✅ `src/lib/format.ts` - Locale-aware currency, number, date formatting

### 4. Design Tokens
- ✅ Updated `tailwind.config.ts` with:
  - 8pt spacing scale (18, 22, 26, 30)
  - Consistent border radius (sm=6px, md=12px, lg=16px, xl=24px, 2xl=32px)
  - Existing box shadows and animations preserved

## 🔄 Integration Steps

### Using PageHeader
```tsx
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";

function InvoicesPage() {
  return (
    <div>
      <PageHeader
        title="Invoices"
        subtitle="Track and manage student invoices"
        actions={
          <>
            <Button variant="outline">Import</Button>
            <Button>Create Invoice</Button>
          </>
        }
      />
      {/* page content */}
    </div>
  );
}
```

### Using EmptyState
```tsx
import { EmptyState } from "@/components/states/EmptyState";
import { Wallet } from "lucide-react";

function InvoicesList() {
  if (invoices.length === 0) {
    return (
      <EmptyState
        icon={<Wallet className="w-10 h-10" />}
        title="No invoices yet"
        description="Create your first invoice to get started. You can import existing records from Excel or add one manually."
        primaryAction={{
          label: "Create invoice",
          onClick: () => navigate("/fees/invoices/new"),
        }}
        secondaryAction={{
          label: "Import",
          onClick: () => openImportDialog(),
        }}
      />
    );
  }
  // ... render table
}
```

### Using Command Menu
```tsx
// In your App.tsx or main layout
import { CommandMenu } from "@/components/navigation/CommandMenu";

function App() {
  return (
    <>
      <CommandMenu />
      {/* rest of your app */}
    </>
  );
}
```

### Using Skeletons
```tsx
import { TableSkeleton } from "@/components/skeleton/TableSkeleton";

function StudentsTable() {
  if (isLoading) {
    return <TableSkeleton columns={6} rows={10} />;
  }
  // ... render actual table
}
```

### Using Format Utilities
```tsx
import { formatMoney, formatDate } from "@/lib/format";

function InvoiceCard({ invoice }) {
  return (
    <div>
      <p>{formatMoney(invoice.amount, "KES", "en-KE")}</p>
      <p>{formatDate(invoice.dueDate, "en-KE")}</p>
    </div>
  );
}
```

## 📋 Remaining P0 Tasks

### Button Variants
- [ ] Update `src/components/ui/button.tsx` with:
  - `primary` - main actions (already default)
  - `secondary` - secondary actions (already exists)
  - `tertiary` - subtle actions (transparent bg)
  - `danger` - destructive actions (red)
  - `link` - link-style buttons

### Form Components with Inline Validation
- [ ] Create `src/components/forms/TextField.tsx`
- [ ] Create `src/components/forms/PhoneField.tsx` with country selector
- [ ] Create `src/components/forms/DateField.tsx` using DatePicker
- [ ] Create `src/components/forms/MoneyField.tsx`
- [ ] Integrate with React Hook Form + Zod

### Data Table Component
- [ ] Create `src/components/table/DataTable.tsx` with:
  - Sticky headers
  - Column resizing & visibility
  - Row selection & bulk actions
  - Density toggle (compact/comfortable)
  - Keyboard navigation

## 🎯 P1 Tasks (High-Value)

### Role-Aware Dashboards
- [ ] Create `src/pages/dashboard/PrincipalDashboard.tsx`
- [ ] Create `src/pages/dashboard/TeacherDashboard.tsx`
- [ ] Create `src/pages/dashboard/FinanceDashboard.tsx`
- [ ] Each showing 3-5 KPIs + top 3 quick actions

### Import Wizard
- [ ] Create `src/components/import/ImportWizard.tsx`
- [ ] Create `src/components/import/MappingStep.tsx`
- [ ] Create `src/components/import/ValidationStep.tsx`
- [ ] Support CSV & XLSX
- [ ] Row-level error reporting

## 🏗️ P2 Tasks (Foundation)

### Typography Component
- [ ] Create `src/components/ui/Typography.tsx`
- [ ] Define scale: Display, H1, H2, Body, Caption

### Motion System
- [ ] Create `src/components/transition/` wrappers
- [ ] Route transitions (fade + slide)
- [ ] Button press feedback (scale 0.98)
- [ ] Modal/drawer springs

### Internationalization
- [ ] Set up `src/i18n/` structure
- [ ] Extract all hardcoded strings
- [ ] Add locale switcher

### Accessibility Audit
- [ ] Run AXE DevTools
- [ ] Test keyboard navigation
- [ ] Add focus styles everywhere
- [ ] ARIA labels for complex widgets

## 🎨 Style Kit Examples

### Button Hierarchy
```tsx
// Primary action
<Button>Create Invoice</Button>

// Secondary action
<Button variant="secondary">Save Draft</Button>

// Tertiary action  
<Button variant="ghost">Cancel</Button>

// Destructive action (with confirmation)
<Button variant="destructive" onClick={confirmDelete}>Delete</Button>
```

### Card Consistency
```tsx
<Card className="rounded-2xl shadow-md">
  <CardHeader className="pb-2">
    <CardTitle className="text-lg">Revenue</CardTitle>
    <CardDescription>This month's income</CardDescription>
  </CardHeader>
  <CardContent className="pt-0">
    <p className="text-3xl font-bold">{formatMoney(revenue, "KES")}</p>
  </CardContent>
</Card>
```

## ✅ QA Checklist

- [x] Breadcrumbs appear on every route with PageHeader
- [x] Command menu (Cmd/Ctrl+K) for quick navigation
- [x] Empty states with helpful copy and actions
- [x] Skeletons prevent layout shift
- [x] Format utilities for currency/dates
- [x] Design tokens (8pt grid, consistent radii)
- [ ] One primary action per page
- [ ] Form errors inline within 150ms
- [ ] Tables: sticky headers, bulk actions
- [ ] Button variants enforced
- [ ] Import wizard with validation
- [ ] Role-aware dashboards
- [ ] Focus visible everywhere
- [ ] Color contrast passes AA
- [ ] Zero CLS on route changes

## 📚 Documentation

- Breadcrumbs auto-generate from route paths
- PageHeader required on all content pages
- EmptyState for any zero-state UI
- Use TableSkeleton/CardSkeleton during loading
- formatMoney/formatDate respect tenant locale

## 🔗 Related Files

- `src/components/layout/DashboardLayout.tsx` - Main layout
- `src/components/ui/button.tsx` - Button component
- `tailwind.config.ts` - Design tokens
- `src/index.css` - CSS variables
