import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CommunityPost } from '@agronavis/shared-types';
import { communityApi } from '@/services/endpoints';

export type { CommunityPost };

/** What the cache holds for an infinite query. */
type Paged = { pages: CommunityPost[][]; pageParams: unknown[] };

const PAGE = 30;

/**
 * The feed, a page at a time.
 *
 * It asked for thirty posts and stopped there, so anything older than the
 * newest thirty could not be reached at all — a question answered last month
 * was gone, and the API had taken an `offset` the whole time.
 *
 * Pages are flattened into one list because every consumer wants the feed,
 * not the pages it arrived in.
 */
export function useCommunityPosts() {
  const query = useInfiniteQuery({
    queryKey: ['community', 'posts'],
    queryFn: ({ pageParam }) => communityApi.listPosts({ limit: PAGE, offset: pageParam }),
    initialPageParam: 0,
    // A short page is the end of the feed; asking again would return nothing.
    getNextPageParam: (last, all) =>
      last.length < PAGE ? undefined : all.reduce((n, p) => n + p.length, 0),
    staleTime: 60_000,
  });

  return {
    ...query,
    data: query.data?.pages.flat(),
  };
}

export function useCreatePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: communityApi.createPost,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['community', 'posts'] }),
  });
}

/**
 * Upvote toggle. The count comes back from the server, so two people voting at
 * once can no longer overwrite each other.
 */
export function useToggleVote() {
  const queryClient = useQueryClient();
  const queryKey = ['community', 'posts'];

  /**
   * Edit one post wherever it sits in the paged cache.
   *
   * The feed is an infinite query, so the cache holds `{ pages: Post[][] }`
   * rather than a flat list. Writing an array over it, which an explicit type
   * argument on setQueryData will let you do unnoticed, replaces the paging
   * state and empties the feed.
   */
  const editPost = (postId: string, edit: (post: CommunityPost) => CommunityPost) =>
    queryClient.setQueryData<Paged>(queryKey, (old) =>
      old
        ? {
            ...old,
            pages: old.pages.map((page) =>
              page.map((post) => (post.id === postId ? edit(post) : post)),
            ),
          }
        : old,
    );

  return useMutation({
    mutationFn: ({ postId, liked }: { postId: string; liked: boolean }) =>
      communityApi.vote(postId, liked ? 'down' : 'up'),

    onMutate: async ({ postId, liked }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Paged>(queryKey);
      editPost(postId, (post) => ({
        ...post,
        upvotes: Math.max(0, post.upvotes + (liked ? -1 : 1)),
      }));
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
    },
    onSuccess: ({ upvotes }, { postId }) => {
      editPost(postId, (post) => ({ ...post, upvotes }));
    },
  });
}
