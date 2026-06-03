import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Box } from "@mui/material";
import { type EntityType, type FieldMapping, REQUIRED_FIELDS } from "./importTypes";

interface FieldMappingStepProps {
  entityType: EntityType;
  headers: string[];
  rows: Record<string, unknown>[];
  mapping: FieldMapping;
  onMappingChange: (mapping: FieldMapping) => void;
  fileName: string | undefined;
  isProcessing: boolean;
  onBack: () => void;
  onValidate: () => void;
}

export function FieldMappingStep({
  entityType,
  headers,
  rows,
  mapping,
  onMappingChange,
  fileName,
  isProcessing,
  onBack,
  onValidate,
}: FieldMappingStepProps) {
  const requiredFields = REQUIRED_FIELDS[entityType];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
          Map columns ({rows.length} rows detected)
        </Box>
        {fileName && (
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{fileName}</Box>
        )}
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {requiredFields.map((field) => (
          <Box key={field} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500, width: 160 }}>{field} *</Box>
            <ArrowForwardIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            <Select
              value={mapping[field] || ""}
              onValueChange={(v) =>
                onMappingChange({ ...mapping, [field]: v })
              }
            >
              <SelectTrigger sx={{ flex: 1 }}>
                <SelectValue placeholder="-- Select column --" />
              </SelectTrigger>
              <SelectContent>
                {headers.map((h) => (
                  <SelectItem key={h} value={h}>
                    {h}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        ))}
      </Box>

      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2 }}>
        <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, mb: 1 }}>
          Preview (first 5 rows)
        </Box>
        <ScrollArea sx={{ height: 192 }}>
          <Table>
            <TableHeader>
              <TableRow>
                {requiredFields.map((f) => (
                  <TableHead key={f}>{f}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.slice(0, 5).map((row, idx) => (
                <TableRow key={idx}>
                  {requiredFields.map((f) => (
                    <TableCell key={f}>
                      {mapping[f]
                        ? String(row[mapping[f]] ?? "-")
                        : "-"}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </ScrollArea>
      </Box>

      <Box sx={{ display: 'flex', gap: 1.5 }}>
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button onClick={onValidate} disabled={isProcessing}>
          Next: Validate
        </Button>
      </Box>
    </Box>
  );
}
