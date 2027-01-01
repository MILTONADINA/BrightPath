/** Posts of the school, picked from the server's pages; nothing is typed. */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useInfiniteQuery } from '@tanstack/react-query';
import { academicFailure } from '@/lib/api/academic-versions';
import { listPosts } from './governedApi';
import { COPY, type Family } from './governedCopy';

export function PostPicker({
  family,
  schoolId,
  label,
  multiple,
  value,
  onChange,
}: {
  family: Family;
  schoolId: string;
  label: string;
  multiple: boolean;
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const posts = useInfiniteQuery({
    queryKey: ['lms-governed-posts', family, schoolId],
    retry: false,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => listPosts(family, schoolId, pageParam),
    getNextPageParam: (last) => last.nextAfter ?? undefined,
  });
  const options = posts.data?.pages.flatMap((page) => page.items) ?? [];
  const help = posts.isError
    ? academicFailure(posts.error).message
    : posts.isSuccess && options.length === 0
      ? COPY.noPosts
      : posts.isLoading
        ? COPY.loading
        : ' ';
  return (
    <Box>
      <TextField
        select
        fullWidth
        label={label}
        error={posts.isError}
        helperText={help}
        value={multiple ? value : (value[0] ?? '')}
        SelectProps={{ multiple, open, onOpen: () => setOpen(true), onClose: () => setOpen(false) }}
        onChange={(event) => onChange([event.target.value].flat() as string[])}
      >
        {options.map((post) => (
          <MenuItem key={post.id} value={post.id}>
            {post.label}
          </MenuItem>
        ))}
      </TextField>
      {posts.hasNextPage && (
        <Button size="small" disabled={posts.isFetchingNextPage} onClick={() => void posts.fetchNextPage()}>
          Show more posts
        </Button>
      )}
    </Box>
  );
}
