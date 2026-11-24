/**
 * Parent Home - the guardian's live learner set, as the server sends it.
 *
 * G-04 / `features/feature-21-identity-relationships.md:318`: the self-view is
 * "the live learner set and purposes only". `GET /relationships/me/learners`
 * therefore carries a learner id, the leaf school and the admitted purposes —
 * not a name, class or admission number, which are projections the server has
 * not authorized here. The screen names the learner by the id it was given and
 * prints every purpose, rather than inventing detail or hiding a purpose.
 */
import type { IdentitySelfViewLearner } from "@/lib/api/identity";
import { heldPurposes, purposeLabel } from "@/lib/relationships/learner-purposes";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Box from "@mui/material/Box";

/** A stable, non-invented label for the learner the server listed. */
function learnerHeading(learner: IdentitySelfViewLearner): string {
  return `Learner ${learner.learner_id.slice(0, 8)}`;
}

export function LearnerPurposeBadges({ purposes }: { purposes: readonly string[] }) {
  const held = heldPurposes(purposes);
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
      {held.length === 0 ? (
        <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No live purposes</Box>
      ) : held.map((purpose) => (
        <Badge key={purpose} variant="outline">{purposeLabel(purpose)}</Badge>
      ))}
    </Box>
  );
}

interface ParentLearnerPickerProps {
  learners: readonly IdentitySelfViewLearner[];
  selectedId: string | null;
  onSelect: (learnerId: string) => void;
}

/** The child picker, listing only the learners the live set returned. */
export function ParentLearnerPicker({ learners, selectedId, onSelect }: ParentLearnerPickerProps) {
  if (learners.length <= 1) return null;
  return (
    <Card>
      <CardHeader><CardTitle>Select Child</CardTitle></CardHeader>
      <CardContent>
        <Tabs value={selectedId || learners[0].learner_id} onValueChange={onSelect}>
          <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: `repeat(${learners.length}, 1fr)` }}>
            {learners.map((learner) => (
              <TabsTrigger key={learner.learner_id} value={learner.learner_id}>{learnerHeading(learner)}</TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </CardContent>
    </Card>
  );
}

/** The selected learner: its purposes, and the school each is held at. */
export function ParentLearnerCard({ learner }: { learner: IdentitySelfViewLearner }) {
  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
          <div>
            <CardTitle>{learnerHeading(learner)}</CardTitle>
            <CardDescription>School {learner.organization_id.slice(0, 8)}</CardDescription>
          </div>
          <LearnerPurposeBadges purposes={learner.purposes} />
        </Box>
      </CardHeader>
    </Card>
  );
}
