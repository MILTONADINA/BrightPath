# Quick Start: UI/UX Components

## 🚀 Copy-Paste Components

### Page Header (Required on Every Page)
```tsx
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";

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
```

### Empty State
```tsx
import { EmptyState } from "@/components/states/EmptyState";
import { Users } from "lucide-react";

{data.length === 0 && (
  <EmptyState
    icon={<Users className="w-10 h-10" />}
    title="No students yet"
    description="Add your first student to get started. Import from Excel or add manually."
    primaryAction={{ label: "Add student", onClick: onCreate }}
    secondaryAction={{ label: "Import", onClick: onImport }}
  />
)}
```

### Loading Skeleton
```tsx
import { TableSkeleton } from "@/components/skeleton/TableSkeleton";
import { CardSkeleton } from "@/components/skeleton/CardSkeleton";

{isLoading ? (
  <TableSkeleton columns={6} rows={10} />
) : (
  <DataTable data={students} />
)}

{isLoadingStats ? (
  <CardSkeleton lines={3} />
) : (
  <StatCard {...stats} />
)}
```

### Import Wizard
```tsx
import { ImportWizard } from "@/components/import/ImportWizard";

<ImportWizard
  title="Import Students"
  description="Upload CSV or Excel file with student data"
  requiredFields={["name", "admission_number", "class"]}
  fieldAliases={{
    name: ["student_name", "full_name"],
    admission_number: ["adm_no", "student_id"],
    class: ["class_name", "form"],
  }}
  onImport={async (rows) => {
    // Batch insert logic here
    const result = await batchCreateStudents(rows);
    return { success: result.length, failed: 0 };
  }}
  onComplete={() => {
    queryClient.invalidateQueries(["students"]);
  }}
/>
```

### Format Utilities
```tsx
import { formatMoney, formatDate } from "@/lib/format";

// Currency
<p>{formatMoney(5000, "KES", "en-KE")}</p>
// Output: KES 5,000

// Date
<p>{formatDate(new Date(), "en-KE")}</p>
// Output: Jan 15, 2025
```

## 🎨 Button Hierarchy

```tsx
// Primary action (one per page)
<Button>Create Invoice</Button>

// Secondary action
<Button variant="secondary">Save Draft</Button>

// Tertiary/subtle action
<Button variant="ghost">Cancel</Button>

// Destructive action (always confirm)
<AlertDialog>
  <AlertDialogTrigger asChild>
    <Button variant="danger">Delete Class</Button>
  </AlertDialogTrigger>
  <AlertDialogContent>
    <AlertDialogTitle>Delete class Form 3A?</AlertDialogTitle>
    <AlertDialogDescription>
      Timetables will lose this class, but student records stay.
    </AlertDialogDescription>
    <AlertDialogFooter>
      <AlertDialogCancel>Cancel</AlertDialogCancel>
      <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
```

## 🎯 Keyboard Shortcuts

### Command Menu
Press `Cmd+K` (Mac) or `Ctrl+K` (Windows/Linux) to open the command palette.

Already integrated in `App.tsx` - works everywhere automatically.

### Focus Navigation
- `Tab` - Move to next interactive element
- `Shift+Tab` - Move to previous element
- `Enter` - Activate button/link
- `Esc` - Close modal/dialog

All components have visible focus rings (blue outline).

## 📐 Design Tokens

### Spacing (8pt Grid)
```tsx
// Use multiples of 8px
className="py-8 px-6"    // 64px vertical, 48px horizontal
className="gap-4"        // 32px gap
className="mt-16"        // 128px top margin
```

### Border Radius
```tsx
className="rounded-md"   // 12px - default
className="rounded-lg"   // 16px - cards
className="rounded-xl"   // 24px - emphasized cards
className="rounded-2xl"  // 32px - modals/hero cards
```

### Shadows
```tsx
className="shadow-sm"    // Subtle elevation (cards)
className="shadow-md"    // Medium (hover state)
className="shadow-lg"    // Strong (popovers/dropdowns)
```

### Colors (Semantic Tokens)
```tsx
// ❌ NEVER do this
className="bg-white text-black"

// ✅ ALWAYS use semantic tokens
className="bg-background text-foreground"
className="bg-primary text-primary-foreground"
className="bg-muted text-muted-foreground"
className="bg-destructive text-destructive-foreground"
```

## 🔍 Accessibility

### Skip to Content
Already added globally in `focus.css`:
```tsx
<a href="#main-content" className="skip-to-content">
  Skip to main content
</a>
<main id="main-content">...</main>
```

### ARIA Labels
```tsx
// Buttons with icon only
<Button aria-label="Delete invoice">
  <Trash2 className="h-4 w-4" />
</Button>

// Form inputs
<input
  aria-label="Search students"
  aria-describedby="search-hint"
/>
<p id="search-hint" className="sr-only">
  Type to search by name or admission number
</p>
```

### Screen Reader Text
```tsx
<span className="sr-only">Loading students...</span>
```

## 🎬 Animations (Already Configured)

### Fade In
```tsx
className="animate-fade-in"
```

### Slide Up
```tsx
className="animate-slide-up"
```

### Scale In
```tsx
className="animate-scale-in"
```

### Combined (Enter)
```tsx
className="animate-enter"  // fade + scale together
```

## 📋 Form Validation (Pattern)

```tsx
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const schema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email"),
  phone: z.string().regex(/^\d{9}$/, "Enter 9-digit number"),
});

function StudentForm() {
  const form = useForm({
    resolver: zodResolver(schema),
    mode: "onBlur", // Validate on blur for instant feedback
  });

  return (
    <Form {...form}>
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Full Name</FormLabel>
            <FormControl>
              <Input {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </Form>
  );
}
```

## 🚨 Error States

### Inline Field Error
```tsx
<FormMessage />  // Shows below input automatically with React Hook Form
```

### Toast Notification
```tsx
import { useToast } from "@/hooks/use-toast";

const { toast } = useToast();

toast({
  title: "Invoice created",
  description: "INV-001 has been sent to the parent.",
});

// Error toast
toast({
  title: "Failed to save",
  description: "Please check your connection and try again.",
  variant: "destructive",
});
```

### Alert Dialog (Confirmations)
```tsx
<AlertDialog>
  <AlertDialogTrigger asChild>
    <Button variant="danger">Delete</Button>
  </AlertDialogTrigger>
  <AlertDialogContent>
    <AlertDialogTitle>Are you sure?</AlertDialogTitle>
    <AlertDialogDescription>
      This action cannot be undone.
    </AlertDialogDescription>
    <AlertDialogFooter>
      <AlertDialogCancel>Cancel</AlertDialogCancel>
      <AlertDialogAction onClick={handleDelete}>
        Delete
      </AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
```

## 📊 Data Table Pattern

```tsx
import { TableSkeleton } from "@/components/skeleton/TableSkeleton";
import { EmptyState } from "@/components/states/EmptyState";

function StudentsTable() {
  const { data: students, isLoading } = useQuery(["students"]);

  if (isLoading) {
    return <TableSkeleton columns={6} rows={10} />;
  }

  if (!students || students.length === 0) {
    return (
      <EmptyState
        icon={<Users className="w-10 h-10" />}
        title="No students yet"
        description="Add your first student or import from Excel."
        primaryAction={{ label: "Add student", onClick: onCreate }}
      />
    );
  }

  return (
    <Table>
      <TableHeader className="sticky top-0 bg-background z-10">
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Admission No.</TableHead>
          <TableHead>Class</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {students.map((student) => (
          <TableRow key={student.id}>
            <TableCell>{student.name}</TableCell>
            <TableCell>{student.admission_number}</TableCell>
            <TableCell>{student.class}</TableCell>
            <TableCell className="text-right">
              <Button variant="ghost" size="sm">Edit</Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
```

## 🎯 Common Patterns Checklist

On every page:
- [ ] PageHeader with title, subtitle, actions
- [ ] Breadcrumbs (automatic via PageHeader)
- [ ] One primary button max
- [ ] Empty states for zero data
- [ ] Skeletons during loading
- [ ] Focus styles visible
- [ ] Responsive layout (mobile-first)
- [ ] Semantic color tokens (no hardcoded colors)
- [ ] 8pt spacing grid

## 📚 Files Reference

- **Components**: `src/components/`
  - Layout: `layout/PageHeader.tsx`, `layout/Breadcrumbs.tsx`
  - States: `states/EmptyState.tsx`
  - Skeletons: `skeleton/TableSkeleton.tsx`, `skeleton/CardSkeleton.tsx`
  - Import: `import/ImportWizard.tsx`
  - Navigation: `navigation/CommandMenu.tsx`

- **Utilities**: `src/lib/`
  - Formatting: `format.ts`
  - Logger: `safe-logger.ts`, `production-logger.ts`

- **Styles**: `src/styles/`
  - Focus: `focus.css`
  
- **Config**: 
  - Design tokens: `tailwind.config.ts`
  - CSS variables: `src/index.css`
