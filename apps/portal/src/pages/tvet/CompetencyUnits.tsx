/**
 * Competency Units (feature 91: FR-014, FR-015, FR-016, US-91.8)
 *
 * Units are immutable versions: the catalogue shows each unit's latest version
 * with a version chip and a "New version" action. Edit-in-place and delete are
 * removed; superseded versions are read-only history. A unit can exist before
 * any programme references it, so an empty catalogue is a valid state.
 *
 * Feature 62 FR-006: the accreditor vocabulary versions are listed exactly;
 * two accreditors keep two vocabularies and no universal pass label is shown.
 */

import { useMemo, useState, type ReactNode } from "react";
import AddIcon from "@mui/icons-material/Add";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Skeleton from "@mui/material/Skeleton";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router-dom";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { usePrograms } from "@/hooks/useAcademicData";
import {
  classifyTvetUnitVersionError,
  useTvetCompetencyUnitVersions,
  type TvetCompetencyUnitVersion,
} from "@/hooks/useTvet/competencyUnitVersions";
import { NewUnitVersionDialog } from "./unit-versions/NewUnitVersionDialog";
import { ProgrammeUnitReferenceDialog } from "./unit-versions/ProgrammeUnitReferenceDialog";
import { UnitVersionHistory } from "./unit-versions/UnitVersionHistory";
import { UnitVersionsTable } from "./unit-versions/UnitVersionsTable";
import { AccreditorVocabulariesPanel, CompetencyUnitVocabularyTable } from "./competency-vocabulary-binding";
import { deriveTvetRuleOptions, latestTvetUnitVersions } from "./unit-versions/unitVersionForm";

const PAGE_SIZE = 50;

type NewVersionTarget = { base: TvetCompetencyUnitVersion | null } | null;

export default function CompetencyUnits() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [newTarget, setNewTarget] = useState<NewVersionTarget>(null);
  const [historyKey, setHistoryKey] = useState<string | null>(null);
  const [referenceVersion, setReferenceVersion] = useState<TvetCompetencyUnitVersion | null>(null);

  const catalogue = useTvetCompetencyUnitVersions(organizationId, page, PAGE_SIZE);
  const { data: programs } = usePrograms();
  const rows = useMemo(() => catalogue.data?.data ?? [], [catalogue.data]);
  const ruleOptions = useMemo(() => deriveTvetRuleOptions(rows), [rows]);
  const units = useMemo(() => {
    const term = search.trim().toLowerCase();
    const latest = latestTvetUnitVersions(rows);
    return term ? latest.filter((u) => u.unit_key.toLowerCase().includes(term)) : latest;
  }, [rows, search]);
  const total = catalogue.data?.total ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const reload = () => {
    setNewTarget(null);
    void catalogue.refetch();
  };

  const header = (
    <PageHeader
      title="Competency Units"
      description="Author immutable competency-unit versions under the selected curriculum or accreditor rule"
      actions={
        organizationId ? (
          <>
            <Button component={RouterLink} to="/tvet/units/rule-publication" sx={{ minHeight: 48 }}>
              Rules and invalidations
            </Button>
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => setNewTarget({ base: null })}>
              New unit
            </Button>
          </>
        ) : undefined
      }
    />
  );

  if (!organizationId) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {header}
        <Alert severity="info">Choose a school to see and author its competency units.</Alert>
      </Box>
    );
  }

  let body: ReactNode;
  if (catalogue.isLoading) {
    body = (
      <Box aria-busy="true" aria-label="Loading competency units">
        <Skeleton height={48} />
        <Skeleton height={48} />
        <Skeleton height={48} />
      </Box>
    );
  } else if (catalogue.isError) {
    const kind = classifyTvetUnitVersionError(catalogue.error);
    body =
      kind === "denied" ? (
        <Alert severity="warning">You do not have permission to view competency units in this school.</Alert>
      ) : kind === "unavailable" ? (
        <Alert severity="info">Competency units are not available right now.</Alert>
      ) : (
        <Alert
          severity="error"
          role="alert"
          action={<Button color="inherit" size="small" onClick={() => void catalogue.refetch()}>Retry</Button>}
        >
          The competency units could not be loaded.
        </Alert>
      );
  } else if (rows.length === 0) {
    body = (
      <Box sx={{ textAlign: "center", py: 4, display: "flex", flexDirection: "column", gap: 2, alignItems: "center" }}>
        <Typography variant="h6">No competency units defined yet</Typography>
        <Typography color="text.secondary">
          A unit can be authored before any programme exists; programmes reference exact versions later.
        </Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setNewTarget({ base: null })}>
          Author the first unit
        </Button>
      </Box>
    );
  } else {
    body = (
      <>
        {units.length === 0 ? (
          <Typography color="text.secondary">No units on this page match your search.</Typography>
        ) : (
          <UnitVersionsTable
            units={units}
            onNewVersion={(base) => setNewTarget({ base })}
            onHistory={setHistoryKey}
            onReference={setReferenceVersion}
          />
        )}
        <Box sx={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 1, mt: 2 }}>
          <Button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
            Previous
          </Button>
          <Typography variant="body2">
            Page {page} of {lastPage}
          </Typography>
          <Button onClick={() => setPage((p) => p + 1)} disabled={page >= lastPage}>
            Next
          </Button>
        </Box>
      </>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      {header}
      <TextField
        label="Filter this page by unit key"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        size="small"
        sx={{ maxWidth: "24rem" }}
      />
      <Card>
        <CardContent>
          {body}
          <CompetencyUnitVocabularyTable fetchUnits={!catalogue.isLoading} />
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6" component="h2" sx={{ mb: 2 }}>Accreditor vocabularies</Typography>
          <AccreditorVocabulariesPanel organizationId={organizationId} />
        </CardContent>
      </Card>

      <NewUnitVersionDialog
        open={newTarget !== null}
        organizationId={organizationId}
        base={newTarget?.base ?? null}
        ruleOptions={ruleOptions}
        onClose={() => setNewTarget(null)}
        onReload={reload}
      />
      <UnitVersionHistory
        open={historyKey !== null}
        organizationId={organizationId}
        unitKey={historyKey}
        onClose={() => setHistoryKey(null)}
      />
      <ProgrammeUnitReferenceDialog
        open={referenceVersion !== null}
        organizationId={organizationId}
        version={referenceVersion}
        programmes={programs?.map((p) => ({ id: p.id, name: p.name })) ?? []}
        onClose={() => setReferenceVersion(null)}
      />
    </Box>
  );
}
