import ScienceIcon from "@mui/icons-material/Science";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PendingIcon from "@mui/icons-material/Pending";
import ArticleIcon from "@mui/icons-material/Article";
import SearchIcon from "@mui/icons-material/Search";

import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Box from "@mui/material/Box";

const researchTypes = [
  { value: "thesis", label: "Thesis" },
  { value: "dissertation", label: "Dissertation" },
  { value: "project", label: "Research Project" },
  { value: "capstone", label: "Capstone" },
];

const statusOptions = [
  { value: "proposal", label: "Proposal" },
  { value: "ongoing", label: "Ongoing" },
  { value: "submitted", label: "Submitted" },
  { value: "under_review", label: "Under Review" },
  { value: "corrections", label: "Corrections" },
  { value: "approved", label: "Approved" },
  { value: "published", label: "Published" },
];

interface ResearchProjectStatsProps {
  stats: { total: number; ongoing: number; completed: number; underReview: number };
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  statusFilter: string;
  setStatusFilter: (filter: string) => void;
  typeFilter: string;
  setTypeFilter: (filter: string) => void;
}

export function ResearchProjectStats({
  stats,
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  typeFilter,
  setTypeFilter,
}: ResearchProjectStatsProps) {
  return (
    <>
      {/* Stats */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardDescription sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ScienceIcon sx={{ height: 16, width: 16 }} />
              Total Projects
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{stats.total}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardDescription sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PendingIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              Ongoing
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'primary.main' }}>{stats.ongoing}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardDescription sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ArticleIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
              Under Review
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'warning.main' }}>{stats.underReview}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardDescription sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              Completed
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'success.main' }}>{stats.completed}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Search and Filter */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
            <Box sx={{ position: 'relative', flex: 1 }}>
              <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                placeholder="Search projects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                sx={{ pl: 5 }}
              />
            </Box>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger sx={{ width: { md: '180px' } }}>
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                {statusOptions.map((status) => (
                  <SelectItem key={status.value} value={status.value}>
                    {status.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger sx={{ width: { md: '180px' } }}>
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {researchTypes.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </CardContent>
      </Card>
    </>
  );
}
