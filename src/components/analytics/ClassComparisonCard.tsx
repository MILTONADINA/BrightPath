import { useState } from "react";
import CloseIcon from "@mui/icons-material/Close";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import FilterListIcon from "@mui/icons-material/FilterList";
import RemoveIcon from "@mui/icons-material/Remove";
import SearchIcon from "@mui/icons-material/Search";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useClassComparison } from "@/hooks/useAdvancedAnalytics";
import { useClassSections } from "@/hooks/useAcademicData";
import { useDepartments } from "@/hooks/useDepartments";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import type { ClassComparison } from "@/types/analytics";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export function ClassComparisonCard() {
  const { data: classComparison, isLoading } = useClassComparison();
  const { data: sections } = useClassSections();
  const { data: departments } = useDepartments();
  const { hasRole } = useAuth();

  const [comparisonType, setComparisonType] = useState<"class" | "department" | "course">("class");
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);

  // Determine what user can compare based on role
  const isHOD = hasRole("hod");
  const isDean = hasRole("principal"); // Dean equivalent
  const isAdmin = hasRole("admin");

  // Get available comparison types based on role
  const getAvailableTypes = () => {
    const types = [];
    if (isAdmin || isDean) {
      types.push({ value: "class", label: "By Class" });
      types.push({ value: "department", label: "By Department" });
      types.push({ value: "course", label: "By Course" });
    } else if (isHOD) {
      types.push({ value: "class", label: "By Class (My Department)" });
      types.push({ value: "course", label: "By Course (My Department)" });
    } else {
      types.push({ value: "class", label: "By Class" });
    }
    return types;
  };

  interface ComparisonItem {
    id: string;
    name: string;
    code: string;
  }

  // Get items to display based on comparison type
  const getComparisonItems = (): ComparisonItem[] => {
    switch (comparisonType) {
      case "department":
        return departments?.map((d) => ({
          id: String(d.id),
          name: String(d.name || ''),
          code: String(d.code || ''),
        })) || [];
      case "course":
        // Would filter by HOD's department if applicable
        return sections?.map((s) => ({
          id: String(s.id),
          name: String(s.name || ''),
          code: String(s.name || ''),
        })) || [];
      case "class":
      default:
        return sections?.map((s) => ({
          id: String(s.id),
          name: String(s.name || ''),
          code: String(s.name || ''),
        })) || [];
    }
  };

  const items = getComparisonItems();
  const filteredItems = items.filter((item) =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.code?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSelectItem = (itemId: string) => {
    setSelectedItems(prev =>
      prev.includes(itemId)
        ? prev.filter(id => id !== itemId)
        : [...prev, itemId]
    );
  };

  const handleSelectAll = () => {
    if (selectedItems.length === filteredItems.length) {
      setSelectedItems([]);
    } else {
      setSelectedItems(filteredItems.map((item) => item.id));
    }
  };

  const clearSelection = () => {
    setSelectedItems([]);
  };

  // Filter comparison data based on selection
  const getFilteredComparison = (): ClassComparison[] => {
    if (!classComparison || selectedItems.length === 0) {
      return classComparison?.slice(0, 5) || [];
    }

    // Filter based on selected items (match by class name)
    return classComparison.filter((cls) => {
      return selectedItems.length === 0 || items.some(item => item.name === cls.class);
    }).slice(0, 10);
  };

  const displayData = getFilteredComparison();

  if (isLoading) return <LoadingSpinner />;

  const topClasses = displayData;

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case "up":
        return <TrendingUpIcon className="h-4 w-4 text-success" />;
      case "down":
        return <TrendingDownIcon className="h-4 w-4 text-destructive" />;
      default:
        return <RemoveIcon className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getRankBadge = (rank: number) => {
    if (rank === 1) {
      return <EmojiEventsIcon className="h-5 w-5 text-warning" />;
    }
    return (
      <Badge variant="outline" className="text-lg">
        #{rank}
      </Badge>
    );
  };

  return (
    <Card>
      <CardHeader className="p-6 sm:p-5 md:p-4">
        <div className="flex items-start justify-between gap-5 sm:gap-4">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-2xl sm:text-xl md:text-lg">
              {comparisonType === "department" ? "Department" :
               comparisonType === "course" ? "Course" : "Class"} Performance Comparison
            </CardTitle>
            <CardDescription className="text-base sm:text-sm mt-2 sm:mt-1.5 md:mt-1">
              {isHOD ? "Compare performance within your department" :
               isDean ? "Compare performance across departments and courses" :
               "Comparative analysis across the institution"}
            </CardDescription>
          </div>

          <div className="flex items-center gap-3 sm:gap-2 flex-wrap">
            {selectedItems.length > 0 && (
              <Badge variant="secondary" className="text-sm sm:text-xs">
                {selectedItems.length} selected
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-5 w-5 sm:h-4 sm:w-4 ml-2 sm:ml-1 p-0 touch-manipulation"
                  onClick={clearSelection}
                >
                  <CloseIcon className="h-4 w-4 sm:h-3 sm:w-3" />
                </Button>
              </Badge>
            )}

            <Select value={comparisonType} onValueChange={(value) => setComparisonType(value as "class" | "course" | "department")}>
              <SelectTrigger className="w-[200px] sm:w-[180px] text-base sm:text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {getAvailableTypes().map((type) => (
                  <SelectItem key={type.value} value={type.value} className="text-base sm:text-sm">
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Popover open={filterOpen} onOpenChange={setFilterOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="icon" className="h-11 w-11 sm:h-10 sm:w-10 md:h-9 md:w-9 touch-manipulation" aria-label="Filter comparison">
                  <FilterListIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4" aria-hidden="true" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80" align="end">
                <div className="space-y-4">
                  <div>
                    <h4 className="font-semibold mb-2">
                      Select {comparisonType === "department" ? "Departments" :
                              comparisonType === "course" ? "Courses" : "Classes"}
                    </h4>
                    <p className="text-sm text-muted-foreground mb-3">
                      Choose items to compare
                    </p>
                  </div>

                  <div className="relative">
                    <SearchIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleSelectAll}
                    >
                      {selectedItems.length === filteredItems.length ? "Deselect All" : "Select All"}
                    </Button>
                    <span className="text-xs text-muted-foreground">
                      {selectedItems.length} of {items.length} selected
                    </span>
                  </div>

                  <ScrollArea className="h-[250px] border rounded-lg p-2">
                    <div className="space-y-2">
                      {filteredItems.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-4">
                          No items found
                        </p>
                       ) : (
                         filteredItems.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center space-x-2 p-2 hover:bg-muted/50 rounded"
                          >
                            <Checkbox
                              id={item.id}
                              checked={selectedItems.includes(item.id)}
                              onCheckedChange={() => handleSelectItem(item.id)}
                            />
                            <Label
                              htmlFor={item.id}
                              className="flex-1 cursor-pointer text-sm"
                            >
                              {item.name}
                              {item.code && item.code !== item.name && (
                                <span className="text-xs text-muted-foreground ml-1">
                                  ({item.code})
                                </span>
                              )}
                            </Label>
                          </div>
                        ))
                      )}
                    </div>
                  </ScrollArea>

                  <Button
                    className="w-full"
                    onClick={() => setFilterOpen(false)}
                  >
                    Apply Filters
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-8 sm:space-y-7 md:space-y-6 p-6 sm:p-5 md:p-4">
        {topClasses.length === 0 ? (
          <div className="text-center py-12 sm:py-10 md:py-8 text-muted-foreground">
            <p className="text-lg sm:text-base">No data available for comparison</p>
            <p className="text-sm sm:text-xs mt-3 sm:mt-2">Select items to compare or wait for data to load</p>
          </div>
        ) : (
          topClasses.map((cls, index) => (
            <div key={`class-${cls.class}-${index}`} className="space-y-4 sm:space-y-3 pb-6 sm:pb-5 md:pb-4 border-b last:border-0">
              <div className="flex items-center justify-between gap-5 sm:gap-4">
                <div className="flex items-center gap-4 sm:gap-3 flex-1 min-w-0">
                  <div className="shrink-0">
                    {getRankBadge(cls.rank)}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-semibold text-xl sm:text-lg md:text-base truncate">{cls.class}</h4>
                    <div className="flex items-center gap-3 sm:gap-2 mt-2 sm:mt-1.5 md:mt-1 flex-wrap">
                      {getTrendIcon(cls.trend)}
                      <span
                        className={`text-base sm:text-sm ${
                          cls.trend === "up"
                            ? "text-success"
                            : cls.trend === "down"
                            ? "text-destructive"
                            : "text-muted-foreground"
                        }`}
                      >
                        {cls.change > 0 ? "+" : ""}
                        {cls.change}% from last term
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-3xl sm:text-2xl md:text-xl lg:text-lg font-bold">{cls.averageScore}%</p>
                  <p className="text-sm sm:text-xs text-muted-foreground mt-1">Average</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-4">
                <div className="space-y-3 sm:space-y-2">
                  <div className="flex items-center justify-between text-sm sm:text-xs">
                    <span className="text-muted-foreground">Performance</span>
                    <span className="font-medium">{cls.averageScore}%</span>
                  </div>
                  <Progress value={cls.averageScore} className="h-3 sm:h-2.5 md:h-2" />
                </div>

                <div className="space-y-3 sm:space-y-2">
                  <div className="flex items-center justify-between text-sm sm:text-xs">
                    <span className="text-muted-foreground">Attendance</span>
                    <span className="font-medium">{cls.attendance}%</span>
                  </div>
                  <Progress value={cls.attendance} className="h-3 sm:h-2.5 md:h-2" />
                </div>

                <div className="space-y-3 sm:space-y-2">
                  <div className="flex items-center justify-between text-sm sm:text-xs">
                    <span className="text-muted-foreground">Behavior</span>
                    <span className="font-medium">{cls.behavior}%</span>
                  </div>
                  <Progress value={cls.behavior} className="h-3 sm:h-2.5 md:h-2" />
                </div>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
