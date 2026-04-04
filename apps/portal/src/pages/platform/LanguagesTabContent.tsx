import CircularProgress from "@mui/material/CircularProgress";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import Box from "@mui/material/Box";

interface Language {
  code: string;
  name: string;
  native_name: string;
  is_enabled: boolean;
  completion_percent: number;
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
            <CardDescription>Enable languages and view translation progress</CardDescription>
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
            <select
              value={defaultLanguage}
              onChange={(e) => onDefaultLanguageChange(e.target.value)}
              sx={{ border: 1, borderColor: 'divider', borderRadius: 1, px: 1.5, py: 0.5 }}
            >
              {languages.filter(l => l.is_enabled).map(l => (
                <option key={l.code} value={l.code}>{l.name} ({l.native_name})</option>
              ))}
            </select>
          </Box>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Language</TableHead>
                <TableHead>Native Name</TableHead>
                <TableHead>Translation</TableHead>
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
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box sx={{ width: '96px', height: '8px', bgcolor: 'gray.200', borderRadius: '9999px', overflow: 'hidden' }}>
                        <Box
                          className={`h-full ${lang.completion_percent === 100 ? "bg-green-500" : lang.completion_percent >= 70 ? "bg-yellow-500" : "bg-red-500"}`}
                          sx={{ width: `${lang.completion_percent}%` }}
                        />
                      </Box>
                      <Box component="span" sx={{ fontSize: '0.875rem' }}>{lang.completion_percent}%</Box>
                    </Box>
                  </TableCell>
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
