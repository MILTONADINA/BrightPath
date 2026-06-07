import Box from "@mui/material/Box";
import PaletteIcon from "@mui/icons-material/Palette";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface BrandingPreviewProps {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  activeFilled: "primary" | "secondary";
  onSetActiveFilled: (value: "primary" | "secondary") => void;
}

export function BrandingPreview({
  primaryColor,
  secondaryColor,
  accentColor,
  activeFilled,
  onSetActiveFilled,
}: BrandingPreviewProps) {
  return (
    <Card sx={{ mt: 3 }}>
      <CardHeader>
        <CardTitle sx={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 1 }}>
          <PaletteIcon sx={{ height: 16, width: 16 }} />
          Preview
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' }, mb: 2 }}>
          <Box
            sx={{ height: 96, borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: activeFilled === "primary" ? primaryColor : secondaryColor }}
          >
            <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'common.white', fontWeight: 500 }}>
              Primary
            </Box>
          </Box>
          <Box
            sx={{ height: 96, borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: activeFilled === "primary" ? secondaryColor : primaryColor }}
          >
            <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'common.white', fontWeight: 500 }}>
              Secondary
            </Box>
          </Box>
          <Box
            sx={{ height: 96, borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: accentColor }}
          >
            <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'common.white', fontWeight: 500 }}>
              Accent
            </Box>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              type="button"
              onClick={() => onSetActiveFilled("primary")}
              aria-pressed={activeFilled === "primary"}
              variant={activeFilled === "primary" ? undefined : "outline"}
              style={
                activeFilled === "primary"
                  ? { backgroundColor: primaryColor, borderColor: primaryColor, color: "#fff" }
                  : { backgroundColor: "transparent", color: primaryColor, borderColor: primaryColor }
              }
              title="Click to preview as filled"
            >
              Primary Button
            </Button>
            <Button
              type="button"
              onClick={() => onSetActiveFilled("secondary")}
              aria-pressed={activeFilled === "secondary"}
              variant={activeFilled === "secondary" ? undefined : "outline"}
              style={
                activeFilled === "secondary"
                  ? { backgroundColor: secondaryColor, borderColor: secondaryColor, color: "#fff" }
                  : { backgroundColor: "transparent", color: secondaryColor, borderColor: secondaryColor }
              }
              title="Click to preview as filled"
            >
              Secondary Button
            </Button>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
