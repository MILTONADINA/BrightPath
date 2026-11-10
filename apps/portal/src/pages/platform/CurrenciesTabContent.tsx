import CircularProgress from "@mui/material/CircularProgress";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import Box from "@mui/material/Box";
import { CURRENCY_CATALOG, type CurrencyCatalogEntry } from "./currency-catalog";
import {  } from "@mui/material";

export interface CurrencyRow extends CurrencyCatalogEntry {
  is_enabled: boolean;
  /**
   * The rate stored in `currency_rates`, as a STRING (Decimal(10,6)), or null
   * when nothing has ever been recorded for this pair. Null renders as "Not
   * set" — this table used to show nine hand-typed numbers instead, and
   * persist them.
   */
  rate: string | null;
  effective_date: string | null;
  /** Operator's in-progress edit, before Save. */
  draft: string;
}

interface CurrenciesTabContentProps {
  rows: CurrencyRow[];
  /**
   * The unit every rate is quoted INTO, as stated by the backend. Passed in
   * rather than imported: a copy of this value on the client is what silently
   * wrote every rate into a pair the platform never reads.
   */
  quoteCurrency: string;
  defaultCurrency: string;
  ratesLoading: boolean;
  ratesError: unknown;
  isSaving: boolean;
  onDefaultCurrencyChange: (code: string) => void;
  onToggle: (code: string) => void;
  onRateDraftChange: (code: string, value: string) => void;
  onSave: () => void;
}

export function CurrenciesTabContent({
  rows,
  quoteCurrency,
  defaultCurrency,
  ratesLoading,
  ratesError,
  isSaving,
  onDefaultCurrencyChange,
  onToggle,
  onRateDraftChange,
  onSave,
}: CurrenciesTabContentProps) {
  const enabled = rows.filter((r) => r.is_enabled);

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle>Supported Currencies</CardTitle>
            <CardDescription>
              Record the reference rate into{' '}
              {quoteCurrency}. Rates are read from and written to the
              platform rate table used to convert tenant revenue. The Enabled
              toggle is a recorded preference only — nothing reads it, so it does
              not restrict where a currency can be used.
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
            <Label>Default Currency:</Label>
            {enabled.length === 0 ? (
              <Box component="span" sx={{ color: 'text.secondary' }} data-testid="no-enabled-currencies">
                No currency is enabled yet.
              </Box>
            ) : (
              <Box component="select"
                value={defaultCurrency}
                onChange={(e) => onDefaultCurrencyChange(e.target.value)}
                sx={{ border: 1, borderColor: 'divider', borderRadius: 1, px: 1.5, py: 0.5 }}
              >
                {enabled.map((c) => (
                  <option key={c.code} value={c.code}>{c.code} - {c.name}</option>
                ))}
              </Box>
            )}
          </Box>

          {ratesError ? (
            <Box sx={{ color: 'error.main' }} data-testid="rates-error">
              Stored exchange rates could not be loaded, so none are shown.
            </Box>
          ) : null}

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Currency</TableHead>
                <TableHead>Symbol</TableHead>
                <TableHead>Rate to {quoteCurrency}</TableHead>
                <TableHead>Recorded</TableHead>
                <TableHead>Status</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>Enabled</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {CURRENCY_CATALOG.length === 0 ? (
                <TableRow>
                  <TableCell>No currencies configured</TableCell>
                </TableRow>
              ) : rows.map((currency) => (
                <TableRow key={currency.code}>
                  <TableCell>
                    <div>
                      <Box sx={{ fontWeight: 500 }}>{currency.code}</Box>
                      <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{currency.name}</Box>
                    </div>
                  </TableCell>
                  <TableCell sx={{ fontSize: '1.25rem' }}>{currency.symbol}</TableCell>
                  <TableCell>
                    {currency.code === quoteCurrency ? (
                      <Box component="span" sx={{ color: 'text.secondary' }}>1</Box>
                    ) : (
                      <Input
                        type="text"
                        inputMode="decimal"
                        aria-label={`Rate ${currency.code} to ${quoteCurrency}`}
                        placeholder={ratesLoading ? '' : 'Not set'}
                        value={currency.draft}
                        onChange={(e) => onRateDraftChange(currency.code, e.target.value)}
                        sx={{ width: 128 }}
                        disabled={ratesLoading}
                      />
                    )}
                  </TableCell>
                  <TableCell sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    {currency.effective_date ?? '—'}
                  </TableCell>
                  <TableCell>
                    {defaultCurrency === currency.code && (
                      <Badge variant="default">Default</Badge>
                    )}
                  </TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>
                    <Switch
                      checked={currency.is_enabled}
                      onCheckedChange={() => onToggle(currency.code)}
                      disabled={defaultCurrency === currency.code}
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
