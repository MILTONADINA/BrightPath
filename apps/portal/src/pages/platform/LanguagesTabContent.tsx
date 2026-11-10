import CircularProgress from "@mui/material/CircularProgress";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import Box from "@mui/material/Box";
import {  } from "@mui/material";

/*
 * The "Translation" column is gone. It drew a coloured bar and an "N%" label
 * from `completion_percent`, seeded 100 / 85 / 70 / 45 / 30 / 25 in the parent
 * page's DEFAULT_LANGUAGES literal and then persisted by Save Changes. Nothing
 * measured it — the only real coverage figure in the repo is the locale-parity
 * suite's missing-key ratchet, which is a build-time artefact and was never
 * connected to this screen. A column that states an unmeasured number is worse
 * than no column.
 */

interface Language {
  code: string;
  name: string;
  native_name: string;
  is_enabled: boolean;
}

interface LanguagesTabContentProps {
  languages: Language[];
  defaultLanguage: string;
  onDefaultLanguageChange: (value: string) => void;
  onToggleLanguage: (code: string) => void;
  onSave: () => void;
  isSaving: boolean;
}

export function LanguagesTabContent({
  languages,
  defaultLanguage,
  onDefaultLanguageChange,
  onToggleLanguage,
  onSave,
  isSaving,
}: LanguagesTabContentProps) {
  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle>Supported Languages</CardTitle>
            <CardDescription data-testid="languages-toggle-not-applied">
              Recorded preference only — the enabled toggle is stored under platform
              settings and read by nothing, so switching a language off here does not
              remove it from any surface.
            </CardDescription>
          </div>
          <Button onClick={onSave} disabled={isSaving}>
            {isSaving ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : null}
            Save Changes
          </Button>
        </Box>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Label>Default Language:</Label>
            <Box component="select"
              value={defaultLanguage}
              onChange={(e) => onDefaultLanguageChange(e.target.value)}
              sx={{ border: 1, borderColor: 'divider', borderRadius: 1, px: 1.5, py: 0.5 }}
            >
              {languages.filter(l => l.is_enabled).map(l => (
                <option key={l.code} value={l.code}>{l.name} ({l.native_name})</option>
              ))}
            </Box>
          </Box>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Language</TableHead>
                <TableHead>Native Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>Enabled</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {languages.map((lang) => (
                <TableRow key={lang.code}>
                  <TableCell>
                    <Box sx={{ fontWeight: 500 }}>{lang.name}</Box>
                  </TableCell>
                  <TableCell>{lang.native_name}</TableCell>
                  <TableCell>
                    {defaultLanguage === lang.code && (
                      <Badge variant="default">Default</Badge>
                    )}
                  </TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>
                    <Switch
                      checked={lang.is_enabled}
                      onCheckedChange={() => onToggleLanguage(lang.code)}
                      disabled={defaultLanguage === lang.code}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </CardContent>
    </Card>
  );
}
