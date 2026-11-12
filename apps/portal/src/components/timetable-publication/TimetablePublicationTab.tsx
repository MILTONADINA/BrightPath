/**
 * Timetable publication operations tab (feature 89): versions with withdraw /
 * supersede, reasoned clash exceptions, per-recipient deliveries and the
 * utilization report. Mounted from the Timetable page.
 *
 * Every decision is made by NestJS behind its own capability (view, withdraw,
 * exception, utilization); this tab only shows what the server answers. While
 * the owner has granted no capability (OWNER-GRANT-001, deny by default) each
 * section shows the server's permission refusal rather than hiding the reason.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTerms } from "@/hooks/useAcademicData";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import {
  isValidTimeZone,
  type DraftCollisionHint,
  type TimetableVersionItem,
  type UtilizationReport as Report,
} from "@/hooks/useTimetablePublication";
import { DeliveriesTable } from "./DeliveriesTable";
import { ExceptionsDrawer } from "./ExceptionsDrawer";
import { UtilizationReport } from "./UtilizationReport";
import { VersionsList } from "./VersionsList";

export interface TimetablePublicationTabProps {
  /** Academic period (terms.id). When omitted the tab offers a period picker. */
  periodId?: string;
  /** School IANA timezone when the host page knows it. */
  schoolTimezone?: string;
  /** Collisions from the current draft's validation report, offered to the reviewer. */
  collisions?: readonly DraftCollisionHint[];
  /** Opens the draft editor, where a validated replacement is published. */
  onRequestSupersede?: () => void;
}

type Section = "versions" | "deliveries" | "utilization";

export default function TimetablePublicationTab(props: TimetablePublicationTabProps) {
  const { collisions, onRequestSupersede } = props;
  const terms = useTerms();
  const tenant = useTenantConfig();
  const [pickedPeriod, setPickedPeriod] = useState<string>("");
  const [section, setSection] = useState<Section>("versions");
  const [selected, setSelected] = useState<TimetableVersionItem | null>(null);
  const [exceptionsFor, setExceptionsFor] = useState<TimetableVersionItem | null>(null);
  const [exceptionsOpen, setExceptionsOpen] = useState(false);
  const [pointerVersion, setPointerVersion] = useState<number | null>(null);

  const termList = useMemo(() => terms.data ?? [], [terms.data]);
  const periodId = props.periodId ?? (pickedPeriod || undefined);
  const term = termList.find((t) => t.id === periodId);

  useEffect(() => {
    if (props.periodId || pickedPeriod || termList.length === 0) return;
    const current = termList.find((t) => t.is_current);
    if (current) setPickedPeriod(current.id);
  }, [props.periodId, pickedPeriod, termList]);

  useEffect(() => {
    // A different period has different versions and a different pointer.
    setSelected(null);
    setExceptionsFor(null);
    setExceptionsOpen(false);
    setPointerVersion(null);
  }, [periodId]);

  // Never default a timezone: the host page's value, else the tenant's configured one.
  const configured = tenant.config?.locale?.timezone;
  const timezone = isValidTimeZone(props.schoolTimezone)
    ? props.schoolTimezone
    : isValidTimeZone(configured)
      ? configured
      : null;

  const onReport = useCallback(
    (report: Report) => {
      if (report.scope.period_id === periodId) setPointerVersion(report.source_versions.pointer_version);
    },
    [periodId],
  );

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
      <Stack spacing={2}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "center" }}
          justifyContent="space-between">
          <Typography variant="h5" component="h2">Publication</Typography>
          <Chip
            label={timezone ? `School timezone: ${timezone}` : "School timezone unknown"}
            color={timezone ? "default" : "warning"}
            variant="outlined"
          />
        </Stack>

        {!props.periodId ? (
          <TextField select label="Academic period" value={pickedPeriod}
            onChange={(e) => setPickedPeriod(e.target.value)} sx={{ maxWidth: 360 }}
            disabled={terms.isLoading} helperText={terms.isError ? "Periods could not be loaded." : undefined}>
            {termList.map((t) => (
              <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>
            ))}
          </TextField>
        ) : null}

        {!periodId ? (
          <Typography color="text.secondary">Choose an academic period to see its timetable versions.</Typography>
        ) : (
          <>
            <Tabs value={section} onChange={(_e, v: Section) => setSection(v)}
              aria-label="Timetable publication sections" variant="scrollable" allowScrollButtonsMobile>
              <Tab value="versions" label="Versions" id="tt-pub-tab-versions" aria-controls="tt-pub-panel-versions" />
              <Tab value="deliveries" label="Deliveries" id="tt-pub-tab-deliveries" aria-controls="tt-pub-panel-deliveries" />
              <Tab value="utilization" label="Utilization" id="tt-pub-tab-utilization" aria-controls="tt-pub-panel-utilization" />
            </Tabs>

            <Box role="tabpanel" id="tt-pub-panel-versions" aria-labelledby="tt-pub-tab-versions"
              hidden={section !== "versions"}>
              <VersionsList
                periodId={periodId}
                timezone={timezone}
                pointerVersion={pointerVersion}
                selectedVersionId={selected?.id ?? null}
                onSelectVersion={(v) => { setSelected(v); setSection("deliveries"); }}
                onOpenExceptions={(v) => { setExceptionsFor(v); setExceptionsOpen(true); }}
                onRequestSupersede={onRequestSupersede}
              />
            </Box>
            <Box role="tabpanel" id="tt-pub-panel-deliveries" aria-labelledby="tt-pub-tab-deliveries"
              hidden={section !== "deliveries"}>
              {section === "deliveries" ? (
                <DeliveriesTable versionId={selected?.id ?? null} versionNo={selected?.version_no ?? null}
                  timezone={selected?.school_timezone ?? timezone} />
              ) : null}
            </Box>
            <Box role="tabpanel" id="tt-pub-panel-utilization" aria-labelledby="tt-pub-tab-utilization"
              hidden={section !== "utilization"}>
              {section === "utilization" ? (
                <UtilizationReport key={periodId} periodId={periodId}
                  defaultFrom={term?.start_date?.slice(0, 10)} defaultTo={term?.end_date?.slice(0, 10)}
                  onReport={onReport} />
              ) : null}
            </Box>
          </>
        )}
      </Stack>

      <ExceptionsDrawer
        open={exceptionsOpen}
        version={exceptionsFor}
        timezone={exceptionsFor?.school_timezone ?? timezone}
        collisions={collisions}
        onClose={() => setExceptionsOpen(false)}
      />
    </Paper>
  );
}
