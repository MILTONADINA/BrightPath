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
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useStudents } from "@/hooks/useStudents";

const Students = () => {
  const { hasRole } = useAuth();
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

  const { profile } = useAuth();

  // Fetch students to check if empty
  const { students, isLoading, error } = useStudents();
  const studentsCount = students?.length || 0;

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
        <div className="space-y-6 pb-20 md:pb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold">Students</h1>
              <p className="text-sm sm:text-base text-muted-foreground">
                Manage student enrollment and information
              </p>
            </div>
          </div>

          <StudentsEmptyState
            onAddStudent={() => setIsAddDialogOpen(true)}
            onBulkImport={() => navigate("/csv-management")}
            canManage={canManageStudents}
          />

          <AddStudentDialog
            open={isAddDialogOpen}
            onOpenChange={setIsAddDialogOpen}
          />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-4 sm:space-y-6 pb-20 md:pb-6">
        {/* Quota Warning */}
        <QuotaWarningBanner
          featureKey="max_students"
          label="Students"
          unit=" students"
        />

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">Students</h1>
            <p className="text-sm sm:text-base text-muted-foreground">
              Manage student enrollment and information
            </p>
          </div>
          {canManageStudents && !isMobile && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => navigate("/csv-management")}
                className="min-h-[44px]"
              >
                <UploadIcon className="mr-2 h-4 w-4" />
                Import
              </Button>
              <Button
                onClick={() => setIsAddDialogOpen(true)}
                className="min-h-[44px]"
              >
                <AddIcon className="mr-2 h-4 w-4" />
                Add Student
              </Button>
            </div>
          )}
        </div>

        {/* Mobile FAB */}
        {canManageStudents && isMobile && (
          <Button
            onClick={() => setIsAddDialogOpen(true)}
            className="fixed bottom-20 right-4 h-14 w-14 rounded-full shadow-lg z-40 p-0"
            size="icon"
          >
            <AddIcon className="h-6 w-6" />
          </Button>
        )}

        {/* Search and Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={searchInputRef}
              placeholder="Search students... (Ctrl+K)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 min-h-[44px]"
            />
          </div>

          <Button
            variant="outline"
            onClick={() => setShowFilters(!showFilters)}
            className="min-h-[44px] w-full sm:w-auto"
          >
            <FilterListIcon className="mr-2 h-4 w-4" />
            Filters
            {(classFilter !== "all" || statusFilter !== "all") && (
              <Badge variant="secondary" className="ml-2">
                {[classFilter !== "all", statusFilter !== "all"].filter(Boolean).length}
              </Badge>
            )}
          </Button>
        </div>

        {/* Filters Panel */}
        {showFilters && (
          <div className="flex flex-col sm:flex-row gap-3 p-4 bg-muted/30 rounded-lg border animate-accordion-down">
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger className="w-full sm:w-[200px] min-h-[44px]">
                <SelectValue placeholder="Filter by class" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                <SelectItem value="grade-10">Grade 10</SelectItem>
                <SelectItem value="grade-11">Grade 11</SelectItem>
                <SelectItem value="grade-12">Grade 12</SelectItem>
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-[200px] min-h-[44px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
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
                className="min-h-[44px]"
              >
                <CloseIcon className="mr-2 h-4 w-4" />
                Clear
              </Button>
            )}
          </div>
        )}

        {/* Batch Actions */}
        {selectedStudents.length > 0 && (
          <div className="flex items-center gap-3 p-3 bg-primary/10 rounded-lg border border-primary/20 animate-fade-in">
            <span className="text-sm font-medium">
              {selectedStudents.length} selected
            </span>
            <div className="flex gap-2 ml-auto">
              <Button variant="outline" size="sm" className="min-h-[40px]">
                <DownloadIcon className="mr-2 h-4 w-4" />
                Export
              </Button>
              <Button variant="outline" size="sm" className="min-h-[40px]">
                <DeleteIcon className="mr-2 h-4 w-4" />
                Delete
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedStudents([])}
                className="min-h-[40px]"
              >
                Clear
              </Button>
            </div>
          </div>
        )}

        {/* Students Table/Cards */}
        <StudentsTable
          searchQuery={searchQuery}
          selectedStudents={selectedStudents}
          onSelectionChange={setSelectedStudents}
        />

        <AddStudentDialog
          open={isAddDialogOpen}
          onOpenChange={setIsAddDialogOpen}
        />
      </div>
    </DashboardLayout>
  );
};

export default Students;
