/**
 * Ceremony card (feature 84, FR-013, FR-014): published ceremony versions,
 * and per ceremony its registrations with the retained registration events and
 * the attendance version history. Attendance corrections are append-only: each
 * version is listed in order with its correction reason, nothing is replaced.
 * A registration never implies attendance ("No attendance recorded").
 */
import { useState } from "react";
import Button from "@mui/material/Button";
import Collapse from "@mui/material/Collapse";
import FormControlLabel from "@mui/material/FormControlLabel";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Typography from "@mui/material/Typography";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import { GraduationField, GraduationListCard } from "./GraduationListCard";
import { GraduationStatusChip } from "./GraduationStatusChip";
import { formatGraduationDate } from "./GraduationCards.helpers";
import { useGraduationList } from "./useGraduationList";
import {
  GRADUATION_PATHS,
  registrationsPath,
  type GraduationCeremony,
  type GraduationRegistration,
} from "./graduation-api";

function AttendanceHistory({ registration }: { registration: GraduationRegistration }) {
  if (registration.attendance.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No attendance recorded
      </Typography>
    );
  }
  const latest = registration.attendance[registration.attendance.length - 1];
  return (
    <Stack spacing={0.5}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <Typography variant="body2">Attendance (latest version {latest.version_no}):</Typography>
        <GraduationStatusChip status={latest.status} />
      </Stack>
      <Stack component="ol" sx={{ m: 0, pl: 3 }} aria-label="Attendance version history">
        {registration.attendance.map((version) => (
          <Typography component="li" variant="body2" key={version.id}>
            Version {version.version_no}: {version.status === "PRESENT" ? "Present" : "Not present"}
            {" - "}
            {formatGraduationDate(version.created_at, true)}
            {version.correction_reason ? ` (correction: ${version.correction_reason})` : ""}
          </Typography>
        ))}
      </Stack>
    </Stack>
  );
}

function RegistrationRow({ registration }: { registration: GraduationRegistration }) {
  return (
    <Stack spacing={0.5}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
        <Typography sx={{ fontWeight: 600 }}>Award {registration.award_id.slice(0, 8)}</Typography>
        <GraduationStatusChip status={registration.state} />
      </Stack>
      <GraduationField label="Registered" value={formatGraduationDate(registration.created_at, true)} />
      {registration.events.length > 0 && (
        <Stack component="ol" sx={{ m: 0, pl: 3 }} aria-label="Registration history">
          {registration.events.map((event) => (
            <Typography component="li" variant="body2" key={event.id}>
              {event.event === "CANCELLED" ? "Cancelled" : "Registered"}
              {" - "}
              {formatGraduationDate(event.created_at, true)}
              {event.reason ? ` (${event.reason})` : ""}
            </Typography>
          ))}
        </Stack>
      )}
      <AttendanceHistory registration={registration} />
    </Stack>
  );
}

function CeremonyRegistrations({
  ceremony,
  organizationId,
}: {
  ceremony: GraduationCeremony;
  organizationId: string | null;
}) {
  const list = useGraduationList<GraduationRegistration>(
    registrationsPath(ceremony.id),
    organizationId,
  );
  return (
    <GraduationListCard
      id={`graduation-registrations-${ceremony.id}`}
      title="Registrations"
      description={`Reservations for ${ceremony.title}`}
      emptyText="No registrations"
      list={list}
      getKey={(row) => row.id}
      renderRow={(row) => <RegistrationRow registration={row} />}
    />
  );
}

function CeremonyRow({
  ceremony,
  organizationId,
}: {
  ceremony: GraduationCeremony;
  organizationId: string | null;
}) {
  const [open, setOpen] = useState(false);
  const regionId = `ceremony-${ceremony.id}-registrations`;
  return (
    <Stack spacing={0.5}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
        <Typography sx={{ fontWeight: 600 }}>{ceremony.title}</Typography>
        <GraduationStatusChip status={ceremony.status} />
        <Typography variant="body2" color="text.secondary">
          version {ceremony.version_no}
        </Typography>
      </Stack>
      <GraduationField
        label="When"
        value={`${formatGraduationDate(ceremony.interval_start, true)} to ${formatGraduationDate(ceremony.interval_end, true)}`}
      />
      <GraduationField label="Audience" value={ceremony.audience} />
      <GraduationField label="Seats" value={`${ceremony.reserved_count} of ${ceremony.capacity} reserved`} />
      <Button
        size="small"
        sx={{ alignSelf: "flex-start" }}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={regionId}
        startIcon={open ? <ExpandLessIcon /> : <ExpandMoreIcon />}
      >
        {open ? "Hide registrations" : "Show registrations and attendance"}
      </Button>
      <Collapse in={open} id={regionId} unmountOnExit>
        <CeremonyRegistrations ceremony={ceremony} organizationId={organizationId} />
      </Collapse>
    </Stack>
  );
}

export function CeremonyCard({ organizationId }: { organizationId: string | null }) {
  const [showHistory, setShowHistory] = useState(false);
  const list = useGraduationList<GraduationCeremony>(GRADUATION_PATHS.ceremonies, organizationId, {
    status: showHistory ? "superseded" : "published",
  });
  return (
    <GraduationListCard
      id="graduation-ceremonies"
      title="Ceremonies"
      description="Ceremony versions, reservations and attendance versions"
      emptyText={showHistory ? "No superseded ceremony versions" : "No published ceremonies"}
      list={list}
      getKey={(row) => row.id}
      toolbar={
        <FormControlLabel
          control={
            <Switch checked={showHistory} onChange={(event) => setShowHistory(event.target.checked)} />
          }
          label="Superseded versions"
        />
      }
      renderRow={(row) => <CeremonyRow ceremony={row} organizationId={organizationId} />}
    />
  );
}
