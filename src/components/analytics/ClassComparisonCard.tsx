import { useState } from "react";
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
import { TrendingUp, TrendingDown, Minus, Award, Search, Filter, X } from "lucide-react";
import { useClassComparison } from "@/hooks/useAdvancedAnalytics";
import { useClassSections } from "@/hooks/useAcademicData";
import { useDepartments } from "@/hooks/useStaff";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export function ClassComparisonCard() {
  const { data: classComparison, isLoading } = useClassComparison();
  const { data: sections } = useClassSections();
  const { data: departments } = useDepartments();
  const { roles, hasRole } = useAuth();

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

  // Get items to display based on comparison type
  const getComparisonItems = () => {
    switch (comparisonType) {
      case "department":
        return departments?.map((d: any) => ({
          id: d.id,
          name: d.name,
          code: d.code,
        })) || [];
      case "course":
        // Would filter by HOD's department if applicable
        return sections?.map((s: any) => ({
          id: s.id,
          name: s.name,
          code: s.name,
        })) || [];
      case "class":
      default:
        return sections?.map((s: any) => ({
          id: s.id,
          name: s.name,
          code: s.name,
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
      setSelectedItems(filteredItems.map(item => item.id));
    }
  };

  const clearSelection = () => {
    setSelectedItems([]);
  };

  // Filter comparison data based on selection
  const getFilteredComparison = () => {
    if (!classComparison || selectedItems.length === 0) {
      return classComparison?.slice(0, 5) || [];
    }
    
    // Filter based on selected items
    return classComparison.filter((cls: any) => {
      // This would need to match based on the actual data structure
      return selectedItems.length === 0 || selectedItems.includes(cls.id);
    }).slice(0, 10);
  };

  const displayData = getFilteredComparison();

  if (isLoading) return <LoadingSpinner />;

  const topClasses = displayData;

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case "up":
        return <TrendingUp className="h-4 w-4 text-success" />;
      case "down":
        return <TrendingDown className="h-4 w-4 text-destructive" />;
      default:
        return <Minus className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getRankBadge = (rank: number) => {
    if (rank === 1) {
      return <Award className="h-5 w-5 text-warning" />;
    }
    return (
      <Badge variant="outline" className="text-lg">
        #{rank}
      </Badge>
    );
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <CardTitle>
              {comparisonType === "department" ? "Department" : 
               comparisonType === "course" ? "Course" : "Class"} Performance Comparison
            </CardTitle>
            <CardDescription>
              {isHOD ? "Compare performance within your department" :
               isDean ? "Compare performance across departments and courses" :
               "Comparative analysis across the institution"}
            </CardDescription>
          </div>
          
          <div className="flex items-center gap-2">
            {selectedItems.length > 0 && (
              <Badge variant="secondary">
                {selectedItems.length} selected
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-4 w-4 ml-1 p-0"
                  onClick={clearSelection}
                >
                  <X className="h-3 w-3" />
                </Button>
              </Badge>
            )}
            
            <Select value={comparisonType} onValueChange={(value: any) => setComparisonType(value)}>
              <SelectTrigger className="w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {getAvailableTypes().map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Popover open={filterOpen} onOpenChange={setFilterOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="icon">
                  <Filter className="h-4 w-4" />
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
                    <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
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
      <CardContent className="space-y-6">
        {topClasses.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <p>No data available for comparison</p>
            <p className="text-xs mt-2">Select items to compare or wait for data to load</p>
          </div>
        ) : (
          topClasses.map((cls, index) => (
            <div key={index} className="space-y-3 pb-4 border-b last:border-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {getRankBadge(cls.rank)}
                  <div>
                    <h4 className="font-semibold">{cls.class}</h4>
                    <div className="flex items-center gap-2 mt-1">
                      {getTrendIcon(cls.trend)}
                      <span
                        className={`text-sm ${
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
                <div className="text-right">
                  <p className="text-2xl font-bold">{cls.averageScore}%</p>
                  <p className="text-xs text-muted-foreground">Average</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Performance</span>
                    <span className="font-medium">{cls.averageScore}%</span>
                  </div>
                  <Progress value={cls.averageScore} className="h-2" />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Attendance</span>
                    <span className="font-medium">{cls.attendance}%</span>
                  </div>
                  <Progress value={cls.attendance} className="h-2" />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Behavior</span>
                    <span className="font-medium">{cls.behavior}%</span>
                  </div>
                  <Progress value={cls.behavior} className="h-2" />
                </div>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
