# UI Component Catalog

> **Updated April 2026**: All UI components in `src/components/ui/` are now MUI-based wrappers. The shadcn/ui originals have been fully replaced. 11 unused components were deleted. See `docs/MIGRATION_UI_MUI.md`.

> Last Updated: 2026-01-17

## UI Primitives (`src/components/ui/`)

MUI-based wrapper components (migrated from shadcn/ui):

| Component | File | Purpose |
|-----------|------|---------|
| Button | `button.tsx` | Primary action trigger |
| Card | `card.tsx` | Content container |
| Dialog | `dialog.tsx` | Modal dialogs |
| Table | `table.tsx` | Data tables |
| Form | `form.tsx` | Form wrapper |
| Input | `input.tsx` | Text input |
| Select | `select.tsx` | Dropdown select |
| Tabs | `tabs.tsx` | Tab navigation |
| Accordion | `accordion.tsx` | Collapsible sections |
| Alert | `alert.tsx` | Status messages |
| Badge | `badge.tsx` | Status indicators |
| Calendar | `calendar.tsx` | Date picker calendar |
| Checkbox | `checkbox.tsx` | Boolean toggle |
| Dropdown Menu | `dropdown-menu.tsx` | Context menus |
| Popover | `popover.tsx` | Floating content |
| Sheet | `sheet.tsx` | Slide-out panels |
| Skeleton | `skeleton.tsx` | Loading placeholders |
| Toast | `toast.tsx` | Notifications |
| Tooltip | `tooltip.tsx` | Hover hints |
| Pagination | `pagination.tsx` | Page navigation |

## Shared Components (`src/components/shared/`)

41 reusable application components:

| Component | File | Purpose |
|-----------|------|---------|
| DataTable | `DataTable.tsx` | Data grid with sorting/filtering |
| EmptyState | `EmptyState.tsx` | No data placeholder |
| ErrorState | `ErrorState.tsx` | Error display |
| ErrorBoundary | `ErrorBoundary.tsx` | Error catching wrapper |
| LoadingSpinner | `LoadingSpinner.tsx` | Loading indicator |
| PageHeader | `PageHeader.tsx` | Page title + breadcrumbs |
| StatCard | `StatCard.tsx` | Dashboard metric card |
| FilterPanel | `FilterPanel.tsx` | Search/filter sidebar |
| ConfirmDialog | `ConfirmDialog.tsx` | Confirmation modal |
| EntityDialog | `EntityDialog.tsx` | CRUD dialog wrapper |
| EntityForm | `EntityForm.tsx` | Generic form builder |
| ImportDialog | `ImportDialog.tsx` | CSV import modal |
| ExportDataDialog | `ExportDataDialog.tsx` | Data export modal |
| Wizard | `Wizard.tsx` | Multi-step form wizard |
| QuickActions | `QuickActions.tsx` | Action button bar |
| StatusBadge | `StatusBadge.tsx` | Status indicator |
| SearchInput | `SearchInput.tsx` | Debounced search |
| BaseDashboard | `BaseDashboard.tsx` | Dashboard layout template |
| VirtualizedList | `VirtualizedList.tsx` | Virtualized scrolling |

## Layout Components

| Component | Location | Purpose |
|-----------|----------|---------|
| DashboardLayout | `DashboardLayout.tsx` | Main app layout |
| AppSidebar | `AppSidebar.tsx` | Navigation sidebar |
| ProtectedRoute | `ProtectedRoute.tsx` | Auth guard |
| RBACRoute | `RBACRoute.tsx` | Role guard |
| ErrorBoundary | `ErrorBoundary.tsx` | Error catching |

## Usage Patterns

### Data Table
```tsx
import { DataTable } from "@/components/shared/DataTable";
<DataTable data={items} columns={columns} />
```

### Empty/Loading/Error States
```tsx
import { EmptyState } from "@/components/shared/EmptyState";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
```

### Wizard
```tsx
import { Wizard } from "@/components/shared/Wizard";
<Wizard steps={steps} onComplete={handleComplete} />
```
