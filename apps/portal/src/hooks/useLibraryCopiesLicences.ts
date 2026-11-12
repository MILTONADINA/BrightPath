import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import {
  fetchLibraryCopiesPage,
  fetchLibraryLicencesPage,
  registerLibraryCopy,
  registerLibraryLicence,
  retireLibraryCopy,
  type LibraryCopy,
  type LibraryLicence,
  type RegisterLibraryCopyInput,
  type RegisterLibraryLicenceInput,
} from '@/lib/api/library/copies-licences';
import type { LibraryPage } from '@/lib/api/library/library-request';

export const LIBRARY_COPIES_KEY = ['library-copies'] as const;
export const LIBRARY_LICENCES_KEY = ['library-licences'] as const;

/** FR-006 cursor-paged copy list (FR-002 caps the page on the server). */
export function useLibraryCopies() {
  return useInfiniteQuery<LibraryPage<LibraryCopy>, Error>({
    queryKey: LIBRARY_COPIES_KEY,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      fetchLibraryCopiesPage(typeof pageParam === 'string' ? pageParam : null),
    getNextPageParam: (last) => last.nextCursor,
    retry: false,
  });
}

/** FR-006 cursor-paged licence list. */
export function useLibraryLicences() {
  return useInfiniteQuery<LibraryPage<LibraryLicence>, Error>({
    queryKey: LIBRARY_LICENCES_KEY,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      fetchLibraryLicencesPage(typeof pageParam === 'string' ? pageParam : null),
    getNextPageParam: (last) => last.nextCursor,
    retry: false,
  });
}

/** Mutations never retry on their own: a retry is the librarian's choice. */
export function useRegisterLibraryCopy() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (args: { input: RegisterLibraryCopyInput; intentId: string }) =>
      registerLibraryCopy(args.input, args.intentId),
    onSuccess: () => client.invalidateQueries({ queryKey: LIBRARY_COPIES_KEY }),
    retry: false,
  });
}

export function useRetireLibraryCopy() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (args: { copy: LibraryCopy; intentId: string }) =>
      retireLibraryCopy(args.copy, args.intentId),
    onSuccess: () => client.invalidateQueries({ queryKey: LIBRARY_COPIES_KEY }),
    retry: false,
  });
}

export function useRegisterLibraryLicence() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (args: { input: RegisterLibraryLicenceInput; intentId: string }) =>
      registerLibraryLicence(args.input, args.intentId),
    onSuccess: () => client.invalidateQueries({ queryKey: LIBRARY_LICENCES_KEY }),
    retry: false,
  });
}
