import { useState } from "react";
import Box from "@mui/material/Box";
import CloseIcon from "@mui/icons-material/Close";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import FilterListIcon from "@mui/icons-material/FilterList";
import SearchIcon from "@mui/icons-material/Search";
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
import { filterComparisons } from "./class-comparison-filter";
import { useAuth } from "@/contexts/AuthContext";
import type { ClassComparison } from "@/types/analytics";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ErrorState } from "@/components/shared/ErrorState";

export function ClassComparisonCard() {
  const { data: classComparison, isLoading, error, refetch } = useClassComparison();
  const { data: sections } = useClassSections();
  const { data: departments } = useDepartments();
  const { hasRole } = useAuth();

  // Only "class" is reachable now (see getAvailableTypes); the union is kept so
  // restoring the other groupings is a backend change plus one option, not a
  // type rewrite.
  const [comparisonType, setComparisonType] = useState<"class" | "department" | "course">("class");
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);

  const isHOD = hasRole("hod");
  const isDean = hasRole("principal");

  /**
   * Only "By Class" is offered, because only class grouping exists.
   *
   * GET /analytics/class-comparisons takes no grouping parameter and
   * StatsClassService.getClassComparisons groups by class section, full stop.
   * The other two options changed nothing but the heading — a user who picked
   * "By Department" got class rows under the words "Department Performance
   * Comparison", i.e. data relabelled as something it is not. Restore them
   * together with a backend that can honour them.
   */
  const getAvailableTypes = () => {
    if (isHOD) return [{ value: "class", label: "By Class (My Department)" }];
    return [{ value: "class", label: "By Class" }];
  };

  interface ComparisonItem { id: string; name: string; code: string; }

  const getComparisonItems = (): ComparisonItem[] => {
    switch (comparisonType) {
      case "department":
        return departments?.map((d) => ({ id: String(d.id), name: String(d.name || ''), code: String(d.code || '') })) || [];
      case "course":
        return sections?.map((s) => ({ id: String(s.id), name: String(s.name || ''), code: String(s.name || '') })) || [];
      case "class":
      default:
        return sections?.map((s) => ({ id: String(s.id), name: String(s.name || ''), code: String(s.name || '') })) || [];
    }
  };

  const items = getComparisonItems();
  const filteredItems = items.filter((item) =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.code?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSelectItem = (itemId: string) => {
    setSelectedItems(prev => prev.includes(itemId) ? prev.filter(id => id !== itemId) : [...prev, itemId]);
  };

  const handleSelectAll = () => {
    if (selectedItems.length === filteredItems.length) setSelectedItems([]);
    else setSelectedItems(filteredItems.map((item) => item.id));
  };

  const clearSelection = () => setSelectedItems([]);

  const getFilteredComparison = (): ClassComparison[] =>
    filterComparisons(classComparison, selectedItems);

  const displayData = getFilteredComparison();

  if (isLoading) return <LoadingSpinner />;
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Class comparison unavailable"
        retry={() => void refetch()}
      />
    );
  }

  const topClasses = displayData;

  const getRankBadge = (rank: number) => {
    if (rank === 1) return <EmojiEventsIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />;
    return <Badge variant="outline" sx={{ fontSize: '1.125rem' }}>#{rank}</Badge>;
  };

  return (
    <Card>
      <CardHeader sx={{ p: { md: 2 } }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: { xs: 2.5, sm: 2 } }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>
              {comparisonType === "department" ? "Department" :
               comparisonType === "course" ? "Course" : "Class"} Performance Comparison
            </CardTitle>
            <CardDescription sx={{ fontSize: { sm: '0.875rem' }, mt: { md: 0.5 } }}>
              {isHOD ? "Compare performance within your department" :
               isDean ? "Compare performance across departments and courses" :
               "Comparative analysis across the institution"}
            </CardDescription>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 }, flexWrap: 'wrap' }}>
            {selectedItems.length > 0 && (
              <Badge variant="secondary" sx={{ fontSize: { sm: '0.75rem' } }}>
                {selectedItems.length} selected
                <Button variant="ghost" size="icon" sx={{ height: { sm: 16 }, width: { sm: 16 }, ml: { sm: 0.5 }, p: 0 }} onClick={clearSelection} aria-label="Clear selection">
                  <CloseIcon sx={{ height: { sm: 12 }, width: { sm: 12 } }} />
                </Button>
              </Badge>
            )}

            <Select value={comparisonType} onValueChange={(value) => setComparisonType(value as "class" | "course" | "department")}>
              <SelectTrigger sx={{ width: { sm: '180px' }, fontSize: { sm: '0.875rem' } }}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {getAvailableTypes().map((type) => (
                  <SelectItem key={type.value} value={type.value} sx={{ fontSize: { sm: '0.875rem' } }}>{type.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Popover open={filterOpen} onOpenChange={setFilterOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="icon" sx={{ height: { md: 36 }, width: { md: 36 } }} aria-label="Filter comparison">
                  <FilterListIcon sx={{ height: { md: 16 }, width: { md: 16 } }} aria-hidden="true" />
                </Button>
              </PopoverTrigger>
              <PopoverContent sx={{ width: 320 }} align="end">
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box>
                    <Box component="h4" sx={{ fontWeight: 600, mb: 1 }}>
                      Select {comparisonType === "department" ? "Departments" :
                              comparisonType === "course" ? "Courses" : "Classes"}
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1.5 }}>
                      Choose items to compare
                    </Box>
                  </Box>

                  <Box sx={{ position: 'relative' }}>
                    <SearchIcon sx={{ position: 'absolute', left: 12, top: 12, height: 16, width: 16, color: 'text.secondary' }} />
                    <Input placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} sx={{ pl: 4.5 }} />
                  </Box>

                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Button variant="outline" size="sm" onClick={handleSelectAll}>
                      {selectedItems.length === filteredItems.length ? "Deselect All" : "Select All"}
                    </Button>
                    <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {selectedItems.length} of {items.length} selected
                    </Box>
                  </Box>

                  <ScrollArea sx={{ height: '250px', border: 1, borderColor: 'divider', borderRadius: 2, p: 1 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      {filteredItems.length === 0 ? (
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textAlign: 'center', py: 2 }}>
                          No items found
                        </Box>
                       ) : (
                         filteredItems.map((item) => (
                          <Box key={item.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1, '&:hover': { bgcolor: 'action.hover' }, borderRadius: 1 }}>
                            <Checkbox id={item.id} checked={selectedItems.includes(item.id)} onCheckedChange={() => handleSelectItem(item.id)} />
                            <Label htmlFor={item.id} sx={{ flex: 1, cursor: 'pointer', fontSize: '0.875rem' }}>
                              {item.name}
                              {item.code && item.code !== item.name && (
                                <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary', ml: 0.5 }}>
                                  ({item.code})
                                </Box>
                              )}
                            </Label>
                          </Box>
                        ))
                      )}
                    </Box>
                  </ScrollArea>

                  <Button sx={{ width: '100%' }} onClick={() => setFilterOpen(false)}>Apply Filters</Button>
                </Box>
              </PopoverContent>
            </Popover>
          </Box>
        </Box>
      </CardHeader>
      <CardContent sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 }, p: { md: 2 } }}>
        {topClasses.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: { xs: 6, sm: 5, md: 4 }, color: 'text.secondary' }}>
            <Box component="p" sx={{ fontSize: { xs: '1.125rem', sm: '1rem' } }}>No data available for comparison</Box>
            <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, mt: { xs: 1.5, sm: 1 } }}>Select items to compare or wait for data to load</Box>
          </Box>
        ) : (
          topClasses.map((cls, index) => (
            <Box key={cls.classId} sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 1.5 }, pb: { xs: 3, sm: 2.5, md: 2 }, borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: { xs: 2.5, sm: 2 } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 2, sm: 1.5 }, flex: 1, minWidth: 0 }}>
                  {/* The endpoint returns the list sorted by averageScore
                      descending, so position IS the rank — there is no rank
                      field on the wire, and reading one rendered a bare "#". */}
                  <Box sx={{ flexShrink: 0 }}>{getRankBadge(index + 1)}</Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Box component="h4" sx={{ fontWeight: 600, fontSize: { xs: '1.25rem', sm: '1.125rem', md: '1rem' }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cls.className}</Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 }, mt: { xs: 1, sm: 0.75, md: 0.5 }, flexWrap: 'wrap' }}>
                      {/* No term-over-term trend exists on this endpoint. The
                          card used to render an arrow and "+undefined% from
                          last term" from fields that were never on the wire. */}
                      <Box component="span" sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary' }}>
                        {cls.studentCount} student{cls.studentCount === 1 ? "" : "s"} • {cls.totalGrades} grade{cls.totalGrades === 1 ? "" : "s"}
                      </Box>
                    </Box>
                  </Box>
                </Box>
                <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                  <Box component="p" sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem', md: '1.25rem', lg: '1.125rem' }, fontWeight: 700 }}>{cls.averageScore}%</Box>
                  <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: 0.5 }}>Average</Box>
                </Box>
              </Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: { xs: 2.5, sm: 2 } }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 1 } }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: { xs: '0.875rem', sm: '0.75rem' } }}>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Performance</Box>
                    <Box component="span" sx={{ fontWeight: 500 }}>{cls.averageScore}%</Box>
                  </Box>
                  <Progress value={cls.averageScore} sx={{ height: { md: 8 } }} />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 1 } }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: { xs: '0.875rem', sm: '0.75rem' } }}>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Pass Rate</Box>
                    <Box component="span" sx={{ fontWeight: 500 }}>{cls.passRate}%</Box>
                  </Box>
                  <Progress value={cls.passRate} sx={{ height: { md: 8 } }} />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 1 } }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: { xs: '0.875rem', sm: '0.75rem' } }}>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Students</Box>
                    <Box component="span" sx={{ fontWeight: 500 }}>{cls.studentCount}</Box>
                  </Box>
                </Box>
              </Box>
            </Box>
          ))
        )}
      </CardContent>
    </Card>
  );
}
