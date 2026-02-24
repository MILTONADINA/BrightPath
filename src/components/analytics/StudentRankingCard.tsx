import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import { Medal } from "lucide-react";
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
    if (rank === 1) return <EmojiEventsIcon className="h-5 w-5 text-yellow-500" />;
    if (rank === 2) return <Medal className="h-5 w-5 text-gray-400" />;
    if (rank === 3) return <EmojiEventsIcon className="h-5 w-5 text-amber-600" />;
    return <span className="text-lg font-bold text-muted-foreground">{rank}</span>;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {rankings.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No rankings available
            </p>
          ) : (
            rankings.map((student) => (
              <div
                key={student.id}
                className="flex items-center gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center justify-center w-8">
                  {getRankIcon(student.rank)}
                </div>

                <Avatar className="h-10 w-10">
                  <AvatarImage src={student.avatarUrl} />
                  <AvatarFallback>
                    {student.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .toUpperCase()}
                  </AvatarFallback>
                </Avatar>

                <div className="flex-1">
                  <p className="font-semibold">{student.name}</p>
                  <p className="text-sm text-muted-foreground">
                    Position #{student.rank}
                  </p>
                </div>

                <Badge variant="default" className="text-lg font-bold">
                  {student.score.toFixed(1)}%
                </Badge>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
