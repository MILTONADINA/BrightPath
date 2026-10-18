import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { NumberedPageMeta } from '@/hooks/useActivities';

interface ActivityRegisterControlsProps {
    search: string;
    category: string;
    meta?: NumberedPageMeta;
    onSearchChange: (value: string) => void;
    onCategoryChange: (value: string) => void;
    onPageChange: (page: number) => void;
}

export function ActivityRegisterControls({
    search,
    category,
    meta,
    onSearchChange,
    onCategoryChange,
    onPageChange,
}: ActivityRegisterControlsProps) {
    const page = meta?.page ?? 1;
    return (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
            <TextField
                size="small"
                label="Search activities"
                value={search}
                onChange={(event) => onSearchChange(event.target.value)}
                sx={{ minWidth: 240 }}
            />
            <TextField
                select
                size="small"
                label="Category"
                value={category}
                onChange={(event) => onCategoryChange(event.target.value)}
                sx={{ minWidth: 180 }}
            >
                <MenuItem value="">All categories</MenuItem>
                <MenuItem value="sports">Sports</MenuItem>
                <MenuItem value="club">Clubs</MenuItem>
                <MenuItem value="academic">Academic</MenuItem>
                <MenuItem value="arts">Arts</MenuItem>
                <MenuItem value="community_service">Community service</MenuItem>
            </TextField>
            <Typography sx={{ color: 'text.secondary', flexGrow: 1 }}>
                {meta ? `Page ${page} · ${meta.total} matching activities` : 'Loading totals…'}
            </Typography>
            <Button
                variant="outlined"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
            >
                Previous
            </Button>
            <Button
                variant="outlined"
                disabled={!meta?.hasMore}
                onClick={() => onPageChange(page + 1)}
            >
                Next
            </Button>
        </Box>
    );
}
