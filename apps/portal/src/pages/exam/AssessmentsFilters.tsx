import Box from "@mui/material/Box";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import SearchIcon from "@mui/icons-material/Search";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ASSESSMENT_TYPES } from "@/components/exam/AssessmentFormDialog";

interface Term {
  id: string;
  name: string;
  is_current?: boolean;
}

interface AssessmentsFiltersProps {
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  filterTermId: string;
  onFilterTermIdChange: (value: string) => void;
  filterType: string;
  onFilterTypeChange: (value: string) => void;
  terms: Term[] | undefined;
  selectedCount: number;
  onPublishSelected: () => void;
  isPublishing: boolean;
}

export function AssessmentsFilters({
  searchTerm,
  onSearchTermChange,
  filterTermId,
  onFilterTermIdChange,
  filterType,
  onFilterTypeChange,
  terms,
  selectedCount,
  onPublishSelected,
  isPublishing,
}: AssessmentsFiltersProps) {
  return (
    <>
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
            <Box sx={{ flex: 1, minWidth: 200 }}>
              <Box sx={{ position: 'relative' }}>
                <SearchIcon className="top-1/2 -translate-y-1/2 text-muted-foreground" sx={{ position: 'absolute', left: 12, height: 16, width: 16 }} />
                <Input
                  placeholder="Search assessments..."
                  value={searchTerm}
                  onChange={(e) => onSearchTermChange(e.target.value)}
                  sx={{ pl: 5 }}
                />
              </Box>
            </Box>
            <Select value={filterTermId} onValueChange={onFilterTermIdChange}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by term" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Terms</SelectItem>
                {terms?.map((term) => (
                  <SelectItem key={term.id} value={term.id}>
                    {term.name} {term.is_current && "(Current)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterType} onValueChange={onFilterTypeChange}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {ASSESSMENT_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>
                    {type.charAt(0).toUpperCase() + type.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </CardContent>
      </Card>

      {selectedCount > 0 && (
        <Card>
          <CardContent sx={{ py: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>
                {selectedCount} assessment(s) selected
              </Box>
              <Button
                size="sm"
                onClick={onPublishSelected}
                disabled={isPublishing}
              >
                <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Publish Selected
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}
    </>
  );
}
