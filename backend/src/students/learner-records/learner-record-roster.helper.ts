import type { GovernedMember } from './learner-record-memberships.helper';

/** FR-016: the legacy athlete count plus the memberships in force. */
export async function statsWithMembers<T extends { athletes: number }>(
  stats: Promise<T>,
  members: Promise<GovernedMember[]>,
): Promise<T> {
  const [legacy, held] = await Promise.all([stats, members]);
  return { ...legacy, athletes: legacy.athletes + held.length };
}

/** FR-016: each team's existing roster plus its memberships in force. */
export async function teamsWithMembers<
  T extends {
    id: string;
    sports_team_members: { id: string; status: string | null }[];
  },
>(teams: Promise<T[]>, members: Promise<GovernedMember[]>) {
  const [legacy, held] = await Promise.all([teams, members]);
  return legacy.map((team) => ({
    ...team,
    sports_team_members: [
      ...team.sports_team_members,
      ...held
        .filter((member) => member.team_id === team.id)
        .map(({ id }) => ({ id, status: 'active' })),
    ],
  }));
}
