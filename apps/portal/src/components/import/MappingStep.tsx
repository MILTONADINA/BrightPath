/**
 * Step 2: Column mapping — map file headers to required/optional fields.
 */

import Box from "@mui/material/Box";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { Button } from "@/components/ui/button";

interface MappingStepProps {
  file: File | null;
  rowCount: number;
  headers: string[];
  requiredFields: string[];
  optionalFields: string[];
  mapping: Record<string, string>;
  onMappingChange: (mapping: Record<string, string>) => void;
  onNext: () => void;
  onBack: () => void;
}

export function MappingStep({
  file,
  rowCount,
  headers,
  requiredFields,
  optionalFields,
  mapping,
  onMappingChange,
  onNext,
  onBack,
}: MappingStepProps) {
  const updateField = (field: string, value: string) => {
    onMappingChange({ ...mapping, [field]: value });
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Box component="p" sx={{ fontSize: "0.875rem", fontWeight: 500 }}>
          Map columns ({rowCount} rows detected)
        </Box>
        {file && (
          <Box component="p" sx={{ fontSize: "0.75rem", color: "text.secondary" }}>
            {file.name}
          </Box>
        )}
      </Box>

      {requiredFields.map((field) => (
        <Box key={field} sx={{ display: "flex", alignItems: "center", gap: 2 }}>
          <Box
            component="span"
            sx={{ fontSize: "0.875rem", fontWeight: 500, width: 128 }}
          >
            {field} *
          </Box>
          <ArrowForwardIcon sx={{ height: 16, width: 16, color: "text.secondary" }} />
          <Box
            component="select"
            value={mapping[field] || ""}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
              updateField(field, e.target.value)
            }
            sx={{
              flex: 1,
              border: 1,
              borderColor: "divider",
              borderRadius: 1,
              px: 1.5,
              py: 1,
              fontSize: "0.875rem",
              bgcolor: "background.paper",
            }}
          >
            <option value="">-- Select column --</option>
            {headers.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </Box>
        </Box>
      ))}

      {optionalFields.length > 0 && (
        <Box sx={{ pt: 2, borderTop: 1, borderColor: "divider" }}>
          <Box
            component="p"
            sx={{
              fontSize: "0.875rem",
              fontWeight: 500,
              mb: 2,
              color: "text.secondary",
            }}
          >
            Optional fields
          </Box>
          {optionalFields.map((field) => (
            <Box
              key={field}
              sx={{ display: "flex", alignItems: "center", gap: 2, mb: 1.5 }}
            >
              <Box component="span" sx={{ fontSize: "0.875rem", width: 128 }}>
                {field}
              </Box>
              <ArrowForwardIcon
                sx={{ height: 16, width: 16, color: "text.secondary" }}
              />
              <Box
                component="select"
                value={mapping[field] || ""}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                  updateField(field, e.target.value)
                }
                sx={{
                  flex: 1,
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 1,
                  px: 1.5,
                  py: 1,
                  fontSize: "0.875rem",
                  bgcolor: "background.paper",
                }}
              >
                <option value="">-- Skip --</option>
                {headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </Box>
            </Box>
          ))}
        </Box>
      )}

      <Box sx={{ display: "flex", gap: 1.5, pt: 2 }}>
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button onClick={onNext}>Next: Preview Data</Button>
      </Box>
    </Box>
  );
}
