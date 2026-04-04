/**
 * Step 3: Preview and edit data before validation.
 */

import Box from "@mui/material/Box";
import EditIcon from "@mui/icons-material/Edit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";

interface PreviewStepProps {
  editedRows: Record<string, unknown>[];
  requiredFields: string[];
  mapping: Record<string, string>;
  onUpdateRow: (rowIndex: number, field: string, value: unknown) => void;
  onValidate: () => void;
  onBack: () => void;
}

export function PreviewStep({
  editedRows,
  requiredFields,
  mapping,
  onUpdateRow,
  onValidate,
  onBack,
}: PreviewStepProps) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Box>
          <Box
            component="p"
            sx={{
              fontWeight: 500,
              display: "flex",
              alignItems: "center",
              gap: 1,
            }}
          >
            <EditIcon sx={{ height: 16, width: 16 }} />
            Preview and Edit Data
          </Box>
          <Box
            component="p"
            sx={{ fontSize: "0.875rem", color: "text.secondary" }}
          >
            Review and edit {editedRows.length} rows before validation
          </Box>
        </Box>
      </Box>

      <ScrollArea
        sx={{
          height: "400px",
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
        }}
      >
        <Table>
          <TableHeader
            sx={{
              position: "sticky",
              top: 0,
              bgcolor: "background.default",
              zIndex: 10,
            }}
          >
            <TableRow>
              <TableHead sx={{ width: 48 }}>#</TableHead>
              {requiredFields.map((field) => (
                <TableHead key={field} sx={{ minWidth: "150px" }}>
                  {field.replace(/_/g, " ")} *
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {editedRows.map((row, idx) => (
              <TableRow key={idx}>
                <TableCell sx={{ fontWeight: 500, color: "text.secondary" }}>
                  {idx + 1}
                </TableCell>
                {requiredFields.map((field) => {
                  const headerName = mapping[field];
                  return (
                    <TableCell key={field}>
                      <Input
                        value={String(row[headerName] ?? "")}
                        onChange={(e) =>
                          onUpdateRow(idx, field, e.target.value)
                        }
                        sx={{ height: 32 }}
                      />
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ScrollArea>

      {editedRows.length > 100 && (
        <Box
          component="p"
          sx={{
            fontSize: "0.75rem",
            color: "text.secondary",
            textAlign: "center",
          }}
        >
          Showing all rows. Scroll to see more. All {editedRows.length} rows
          will be validated.
        </Box>
      )}

      <Box sx={{ display: "flex", gap: 1.5, pt: 2 }}>
        <Button variant="outline" onClick={onBack}>
          Back to mapping
        </Button>
        <Button onClick={onValidate}>Next: Validate</Button>
      </Box>
    </Box>
  );
}
