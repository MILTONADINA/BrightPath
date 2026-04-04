import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Box from "@mui/material/Box";

interface Term {
  id: string;
  name: string;
  is_current?: boolean;
}

interface ClassSection {
  id: string;
  name: string;
}

interface Subject {
  id: string;
  name: string;
}

interface CompletenessFiltersProps {
  terms: Term[] | undefined;
  classes: ClassSection[] | undefined;
  subjects: Subject[] | undefined;
  selectedTermId: string;
  selectedClassId: string;
  selectedSubjectId: string;
  onTermChange: (value: string) => void;
  onClassChange: (value: string) => void;
  onSubjectChange: (value: string) => void;
}

export function CompletenessFilters({
  terms,
  classes,
  subjects,
  selectedTermId,
  selectedClassId,
  selectedSubjectId,
  onTermChange,
  onClassChange,
  onSubjectChange,
}: CompletenessFiltersProps) {
  return (
    <Card>
      <CardContent sx={{ pt: 3 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          <Select value={selectedTermId} onValueChange={onTermChange}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Select term" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="current">Current Term</SelectItem>
              {terms?.map((term) => (
                <SelectItem key={term.id} value={term.id}>
                  {term.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={selectedClassId} onValueChange={onClassChange}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Filter by class" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Classes</SelectItem>
              {classes?.map((cls) => (
                <SelectItem key={cls.id} value={cls.id}>
                  {cls.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={selectedSubjectId} onValueChange={onSubjectChange}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Filter by subject" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subjects</SelectItem>
              {subjects?.map((sub) => (
                <SelectItem key={sub.id} value={sub.id}>
                  {sub.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Box>
      </CardContent>
    </Card>
  );
}
