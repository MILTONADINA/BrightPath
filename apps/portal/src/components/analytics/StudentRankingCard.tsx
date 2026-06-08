import Box from "@mui/material/Box";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import MilitaryTechIcon from "@mui/icons-material/MilitaryTech";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { StudentRanking } from "@/types/analytics";

interface StudentRankingCardProps {
  rankings: StudentRanking[];
  title?: string;
  description?: string;
}

export function StudentRankingCard({
  rankings,
  title = "Top Performers",
  description = "Highest scoring students this term",
}: StudentRankingCardProps) {
  const getRankIcon = (rank: number) => {
    if (rank === 1) return <EmojiEventsIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />;
    if (rank === 2) return <MilitaryTechIcon sx={{ height: 20, width: 20, color: 'text.disabled' }} />;
    if (rank === 3) return <EmojiEventsIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />;
    return <Box component="span" sx={{ fontSize: '1.125rem', fontWeight: 700, color: 'text.secondary' }}>{rank}</Box>;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {rankings.length === 0 ? (
            <Box component="p" sx={{ textAlign: 'center', color: 'text.secondary', py: 4 }}>
              No rankings available
            </Box>
          ) : (
            rankings.map((student) => (
              <Box
                key={student.id}
                sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2, '&:hover': { bgcolor: 'action.hover' }, transition: 'all 0.2s' }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32 }}>
                  {getRankIcon(student.rank)}
                </Box>

                <Avatar sx={{ height: 40, width: 40 }}>
                  <AvatarImage src={student.avatarUrl} />
                  <AvatarFallback>
                    {student.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .toUpperCase()}
                  </AvatarFallback>
                </Avatar>

                <Box sx={{ flex: 1 }}>
                  <Box component="p" sx={{ fontWeight: 600 }}>{student.name}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Position #{student.rank}
                  </Box>
                </Box>

                <Badge variant="default" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>
                  {student.score.toFixed(1)}%
                </Badge>
              </Box>
            ))
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
