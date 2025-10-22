import { useState, useRef, useEffect } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Filter, Upload, Download, Trash2, X } from "lucide-react";
import { StudentsTable } from "@/components/students/StudentsTable";
import { AddStudentDialog } from "@/components/students/AddStudentDialog";
import { StudentsEmptyState } from "@/components/students/StudentsEmptyState";
import { useAuth } from "@/contexts/AuthContext";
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

const Students = () => {
  const { hasRole, user } = useAuth();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const searchInputRef = useRef<HTMLInputElement>(null);
  
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [classFilter, setClassFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);

  const canManageStudents = hasRole("admin") || hasRole("principal");
  
  // Get user profile to check school context
  const { data: userProfile } = useQuery({
    queryKey: ["user-profile", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("school_id")
        .eq("id", user.id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });
  
  // Only show student management actions if user has school context
  const hasSchoolContext = !!userProfile?.school_id;

  // Fetch students count to check if empty
  const { data: studentsCount } = useQuery({
    queryKey: ["students-count"],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("students")
        .select("*", { count: "exact", head: true });
      
      if (error) throw error;
      return count || 0;
    },
  });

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

  // Show empty state if no students
  if (studentsCount === 0) {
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
            canManage={canManageStudents && hasSchoolContext}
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
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">Students</h1>
            <p className="text-sm sm:text-base text-muted-foreground">
              Manage student enrollment and information
            </p>
          </div>
          {canManageStudents && hasSchoolContext && !isMobile && (
            <div className="flex gap-2">
              <Button 
                variant="outline"
                onClick={() => navigate("/csv-management")}
                className="min-h-[44px]"
              >
                <Upload className="mr-2 h-4 w-4" />
                Import
              </Button>
              <Button 
                onClick={() => setIsAddDialogOpen(true)}
                className="min-h-[44px]"
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Student
              </Button>
            </div>
          )}
        </div>

        {/* Mobile FAB */}
        {canManageStudents && hasSchoolContext && isMobile && (
          <Button
            onClick={() => setIsAddDialogOpen(true)}
            className="fixed bottom-20 right-4 h-14 w-14 rounded-full shadow-lg z-40 p-0"
            size="icon"
          >
            <Plus className="h-6 w-6" />
          </Button>
        )}

        {/* Search and Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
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
            <Filter className="mr-2 h-4 w-4" />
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
                <X className="mr-2 h-4 w-4" />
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
                <Download className="mr-2 h-4 w-4" />
                Export
              </Button>
              <Button variant="outline" size="sm" className="min-h-[40px]">
                <Trash2 className="mr-2 h-4 w-4" />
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
