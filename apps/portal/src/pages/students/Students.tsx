import { useState, useRef } from "react";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import FilterListIcon from "@mui/icons-material/FilterList";
import SearchIcon from "@mui/icons-material/Search";
import UploadIcon from "@mui/icons-material/Upload";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StudentsTable } from "@/components/students/StudentsTable";
import { AddStudentDialog } from "@/components/students/AddStudentDialog";
import { StudentsEmptyState } from "@/components/students/StudentsEmptyState";
import { QuotaWarningBanner } from "@/components/quota/QuotaWarningBanner";
import { useAuth } from "@/contexts/AuthContext";
import { useVisibility } from "@/hooks/useVisibility";
import { useNavigate } from "react-router-dom";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { useIsMobile } from "@/hooks/useMediaQuery";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useStudents } from "@/hooks/useStudents";
import { useClasses } from "@/hooks/useClasses";
import { useStudentBatchActions } from "./useStudentBatchActions";
import { DestructiveConfirmationDialog } from "@/components/ux/DestructiveConfirmationDialog";
import type { BatchActionStudentRow } from "./useStudentBatchActions";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";

const Students = () => {
  useAuth();
  const { visibilityFlags } = useVisibility();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [classFilter, setClassFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);

  const canManageStudents = visibilityFlags.canAddStudents || visibilityFlags.canImportStudents;

  // Fetch students to check if empty
  const { data: studentsData, isLoading, error } = useStudents();
  const students = studentsData || [];
  const studentsCount = students?.length || 0;

  // Real classes list drives the Class filter (replaces hardcoded grades).
  const { classes } = useClasses();
  const { exportSelected, deleteSelected, deleteDialogProps } = useStudentBatchActions(
    students as unknown as BatchActionStudentRow[],
    selectedStudents,
    () => setSelectedStudents([]),
  );

  // Keyboard shortcuts (desktop only)
  useKeyboardShortcuts([
    {
      key: "k",
      ctrlOrCmd: true,
      callback: () => searchInputRef.current?.focus(),
      description: "Focus search",
    },
    {
      key: "n",
      ctrlOrCmd: true,
      callback: () => {
        if (canManageStudents) setIsAddDialogOpen(true);
      },
      description: "Add new student",
    },
  ]);

  // Show empty state if no students and not loading
  if (!isLoading && studentsCount === 0 && !error) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, pb: { xs: 10, md: 3 } }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: { sm: 'space-between' }, gap: 2 }}>
            <div>
              <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700 }}>Students</Box>
              <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary' }}>
                Manage student enrollment and information
              </Box>
            </div>
          </Box>

          <StudentsEmptyState
            onAddStudent={() => setIsAddDialogOpen(true)}
            onBulkImport={() => { void navigate("/admin/student-import"); /* void: router navigation does not reject unhandled */ }}
            canManage={canManageStudents}
          />

          <AddStudentDialog
            open={isAddDialogOpen}
            onOpenChange={setIsAddDialogOpen}
          />
        </Box>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 3 }, pb: { xs: 10, md: 3 } }}>
        {/* Quota Warning */}
        <QuotaWarningBanner
          featureKey="max_students"
          label="Students"
          unit=" students"
        />

        {/* Header */}
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: { sm: 'space-between' }, gap: 2 }}>
          <div>
            <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700 }}>Students</Box>
            <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary' }}>
              Manage student enrollment and information
            </Box>
          </div>
          {canManageStudents && !isMobile && (
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                variant="outline"
                onClick={() => { void navigate("/admin/student-import"); /* void: router navigation does not reject unhandled */ }}
                sx={{ minHeight: '44px' }}
              >
                <UploadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Import
              </Button>
              <Button
                onClick={() => setIsAddDialogOpen(true)}
                sx={{ minHeight: '44px' }}
              >
                <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Add Student
              </Button>
            </Box>
          )}
        </Box>

        {/* Mobile FAB */}
        {canManageStudents && isMobile && (
          <Button
            aria-label="Add Student"
            onClick={() => setIsAddDialogOpen(true)}
            sx={{ position: 'fixed', bottom: 80, right: 16, height: 56, width: 56, borderRadius: '50%', boxShadow: 3, zIndex: 40, p: 0 }}
            size="icon"
          >
            <AddIcon sx={{ height: 24, width: 24 }} />
          </Button>
        )}

        {/* Search and Filters */}
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1.5 }}>
          <Box sx={{ position: 'relative', flex: 1 }}>
            <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 16, color: 'text.secondary' }} />
            <Input
              ref={searchInputRef}
              placeholder="Search students... (Ctrl+K)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              sx={{ pl: 4.5, minHeight: '44px' }}
            />
          </Box>

          <Button
            variant="outline"
            onClick={() => setShowFilters(!showFilters)}
            sx={{ minHeight: '44px', width: { sm: 'auto' } }}
          >
            <FilterListIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Filters
            {(classFilter !== "all" || statusFilter !== "all") && (
              <Badge variant="secondary" sx={{ ml: 1 }}>
                {[classFilter !== "all", statusFilter !== "all"].filter(Boolean).length}
              </Badge>
            )}
          </Button>
        </Box>

        {/* Filters Panel */}
        {showFilters && (
          <Box sx={{ bgcolor: 'action.hover', display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1.5, p: 2, borderRadius: '8px', border: 1, borderColor: 'divider' }}>
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger sx={{ width: { sm: '200px' }, minHeight: '44px' }}>
                <SelectValue placeholder="Filter by class" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {classes.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id}>
                    {cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger sx={{ width: { sm: '200px' }, minHeight: '44px' }}>
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="graduated">Graduated</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
              </SelectContent>
            </Select>

            {(classFilter !== "all" || statusFilter !== "all") && (
              <Button
                variant="ghost"
                onClick={() => {
                  setClassFilter("all");
                  setStatusFilter("all");
                }}
                sx={{ minHeight: '44px' }}
              >
                <CloseIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Clear
              </Button>
            )}
          </Box>
        )}

        {/* Batch Actions */}
        {selectedStudents.length > 0 && (
          <Box sx={{ bgcolor: (t) => alpha(t.palette.primary.main, 0.1), display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5, borderRadius: '8px', border: 1, borderColor: (t) => alpha(t.palette.primary.main, 0.2) }}>
            <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
              {selectedStudents.length} selected
            </Box>
            <Box sx={{ display: 'flex', gap: 1, ml: 'auto' }}>
              <Button
                variant="outline"
                size="sm"
                onClick={exportSelected}
                sx={{ minHeight: '40px' }}
              >
                <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Export
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={deleteSelected}
                sx={{ minHeight: '40px' }}
              >
                <DeleteIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Delete
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedStudents([])}
                sx={{ minHeight: '40px' }}
              >
                Clear
              </Button>
            </Box>
          </Box>
        )}

        {/* Students Table/Cards */}
        <StudentsTable
          searchQuery={searchQuery}
          selectedStudents={selectedStudents}
          onSelectionChange={setSelectedStudents}
          classFilter={classFilter}
          statusFilter={statusFilter}
        />

        <AddStudentDialog
          open={isAddDialogOpen}
          onOpenChange={setIsAddDialogOpen}
        />
        <DestructiveConfirmationDialog {...deleteDialogProps} />
      </Box>
    </DashboardLayout>
  );
};

export default Students;
