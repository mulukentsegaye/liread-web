import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { Post, PostComment } from '../types';
import { DEFAULT_USER_AVATAR } from '../data/defaults';

function formatTimeAgo(dateIso: string): string {
  const createdAtDate = new Date(dateIso);
  const timeDiffMinutes = Math.floor((Date.now() - createdAtDate.getTime()) / (1000 * 60));
  if (timeDiffMinutes >= 1440) {
    return `${Math.floor(timeDiffMinutes / 1440)}d ago`;
  }
  if (timeDiffMinutes >= 60) {
    return `${Math.floor(timeDiffMinutes / 60)}h ago`;
  }
  if (timeDiffMinutes > 1) {
    return `${timeDiffMinutes}m ago`;
  }
  return 'Just now';
}

interface FetchPostsOptions {
  currentUserId?: string;
  sortBy?: 'latest' | 'top';
  tag?: string;
}

export const postsService = {
  /**
   * Fetch community posts from Supabase with author profile data
   */
  async getPosts(options: FetchPostsOptions = {}): Promise<Post[]> {
    if (!isSupabaseConfigured()) {
      return [];
    }

    let query = supabase
      .from('posts')
      .select(`
        *,
        profiles:user_id (
          username,
          full_name,
          avatar_url
        ),
        post_upvotes (
          user_id
        ),
        post_comments (
          id
        ),
        saved_posts (
          user_id
        )
      `);

    if (options.tag && options.tag !== 'All') {
      query = query.eq('tag', options.tag);
    }

    if (options.sortBy === 'top') {
      query = query.order('upvotes_count', { ascending: false });
    } else {
      query = query.order('created_at', { ascending: false });
    }

    const { data, error } = await query;
    if (error) {
      console.warn('Failed to fetch posts from Supabase:', error.message);
      throw error;
    }

    if (!data) return [];

    // If user is authenticated, query their upvotes and saves for quick flag lookup
    let upvotedPostIds = new Set<string>();
    let savedPostIds = new Set<string>();

    if (options.currentUserId) {
      const [upvotesRes, savesRes] = await Promise.all([
        supabase.from('post_upvotes').select('post_id').eq('user_id', options.currentUserId),
        supabase.from('saved_posts').select('post_id').eq('user_id', options.currentUserId),
      ]);

      if (upvotesRes.data) {
        upvotedPostIds = new Set(upvotesRes.data.map((r) => r.post_id));
      }
      if (savesRes.data) {
        savedPostIds = new Set(savesRes.data.map((r) => r.post_id));
      }
    }

    return data.map((item: any): Post => {
      const profile = item.profiles;
      const timeAgo = formatTimeAgo(item.created_at);

      // Ensure real-time verified counts directly from actual user engagement
      const realUpvotesCount = Array.isArray(item.post_upvotes)
        ? item.post_upvotes.length
        : 0;

      const realCommentsCount = Array.isArray(item.post_comments)
        ? item.post_comments.length
        : 0;

      const realBookmarksCount = typeof item.bookmarks_count === 'number'
        ? item.bookmarks_count
        : (Array.isArray(item.saved_posts)
            ? item.saved_posts.length
            : (savedPostIds.has(item.id) ? 1 : 0));

      const isUpvoted = options.currentUserId
        ? (Array.isArray(item.post_upvotes)
            ? item.post_upvotes.some((u: any) => u.user_id === options.currentUserId)
            : upvotedPostIds.has(item.id))
        : false;

      const isSaved = options.currentUserId
        ? (Array.isArray(item.saved_posts)
            ? item.saved_posts.some((s: any) => s.user_id === options.currentUserId)
            : savedPostIds.has(item.id))
        : false;

      return {
        id: item.id,
        userId: item.user_id,
        authorName: profile?.full_name || profile?.username || 'Fellow Reader',
        authorAvatar: profile?.avatar_url || DEFAULT_USER_AVATAR,
        actionText: item.post_type === 'finished_book' ? 'finished a book' : 'shared a passage',
        timeAgo,
        tag: item.tag || 'General',
        bookTitle: item.book_title,
        bookAuthor: item.book_author,
        coverImageUrl: item.cover_image_url || undefined,
        quoteText: item.quote_text || undefined,
        pageNumber: item.page_number || undefined,
        recommendationText: item.recommendation_text || undefined,
        rating: item.rating || undefined,
        upvotesCount: realUpvotesCount,
        commentsCount: realCommentsCount,
        bookmarksCount: realBookmarksCount,
        isUpvoted,
        isSaved,
        postType: item.post_type,
        createdAt: item.created_at,
      };
    });
  },

  /**
   * Fetch all posts created by a specific user (for viewing their public profile)
   */
  async getUserPosts(authorUserId: string, currentUserId?: string): Promise<Post[]> {
    if (!isSupabaseConfigured() || !authorUserId) {
      return [];
    }

    try {
      const { data, error } = await supabase
        .from('posts')
        .select(`
          *,
          profiles:user_id (
            username,
            full_name,
            avatar_url
          ),
          post_upvotes (
            user_id
          ),
          post_comments (
            id
          ),
          saved_posts (
            user_id
          )
        `)
        .eq('user_id', authorUserId)
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Failed to fetch user posts:', error.message);
        return [];
      }

      if (!data || data.length === 0) return [];

      let upvotedPostIds = new Set<string>();
      let savedPostIds = new Set<string>();

      if (currentUserId) {
        const [upvotesRes, savesRes] = await Promise.all([
          supabase.from('post_upvotes').select('post_id').eq('user_id', currentUserId),
          supabase.from('saved_posts').select('post_id').eq('user_id', currentUserId),
        ]);
        if (upvotesRes.data) upvotedPostIds = new Set(upvotesRes.data.map((r) => r.post_id));
        if (savesRes.data) savedPostIds = new Set(savesRes.data.map((r) => r.post_id));
      }

      return data.map((item: any) => {
        const profile = item.profiles;
        let timeAgo = 'recently';
        if (item.created_at) {
          const diffMs = Date.now() - new Date(item.created_at).getTime();
          const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
          if (diffHrs < 1) timeAgo = 'just now';
          else if (diffHrs < 24) timeAgo = `${diffHrs}h ago`;
          else timeAgo = `${Math.floor(diffHrs / 24)}d ago`;
        }

        const realUpvotesCount = Array.isArray(item.post_upvotes)
          ? item.post_upvotes.length
          : 0;

        const realCommentsCount = Array.isArray(item.post_comments)
          ? item.post_comments.length
          : 0;

        const isUpvoted = currentUserId
          ? (Array.isArray(item.post_upvotes)
              ? item.post_upvotes.some((u: any) => u.user_id === currentUserId)
              : upvotedPostIds.has(item.id))
          : false;

        const realBookmarksCount = typeof item.bookmarks_count === 'number'
          ? item.bookmarks_count
          : (Array.isArray(item.saved_posts)
              ? item.saved_posts.length
              : (savedPostIds.has(item.id) ? 1 : 0));

        const isSaved = currentUserId
          ? (Array.isArray(item.saved_posts)
              ? item.saved_posts.some((s: any) => s.user_id === currentUserId)
              : savedPostIds.has(item.id))
          : false;

        return {
          id: item.id,
          userId: item.user_id,
          authorName: profile?.full_name || profile?.username || 'Fellow Reader',
          authorAvatar: profile?.avatar_url || DEFAULT_USER_AVATAR,
          actionText: item.post_type === 'finished_book' ? 'finished a book' : 'shared a passage',
          timeAgo,
          tag: item.tag || 'General',
          bookTitle: item.book_title,
          bookAuthor: item.book_author,
          coverImageUrl: item.cover_image_url || undefined,
          quoteText: item.quote_text || undefined,
          pageNumber: item.page_number || undefined,
          recommendationText: item.recommendation_text || undefined,
          rating: item.rating || undefined,
          upvotesCount: realUpvotesCount,
          commentsCount: realCommentsCount,
          bookmarksCount: realBookmarksCount,
          isUpvoted,
          isSaved,
          postType: item.post_type,
          createdAt: item.created_at,
        };
      });
    } catch (err) {
      console.warn('getUserPosts error:', err);
      return [];
    }
  },

  /**
   * Create a new post in Supabase
   */
  async createPost(post: Partial<Post>, userId: string): Promise<Post> {
    const newPostRecord = {
      user_id: userId,
      book_title: post.bookTitle || 'Untitled Book',
      book_author: post.bookAuthor || 'Unknown Author',
      cover_image_url: post.coverImageUrl || null,
      quote_text: post.quoteText || null,
      recommendation_text: post.recommendationText || null,
      page_number: typeof post.pageNumber === 'number' ? post.pageNumber : null,
      rating: post.rating || null,
      tag: post.tag || 'General',
      post_type: post.postType || 'passage',
    };

    const { data, error } = await supabase
      .from('posts')
      .insert(newPostRecord)
      .select(`
        *,
        profiles:user_id (
          username,
          full_name,
          avatar_url
        )
      `)
      .single();

    if (error) throw error;

    const profile = (data as any).profiles;
    return {
      id: data.id,
      userId: data.user_id,
      authorName: profile?.full_name || profile?.username || 'You',
      authorAvatar: profile?.avatar_url || DEFAULT_USER_AVATAR,
      actionText: data.post_type === 'finished_book' ? 'finished a book' : 'shared a passage',
      timeAgo: 'Just now',
      tag: data.tag,
      bookTitle: data.book_title,
      bookAuthor: data.book_author,
      coverImageUrl: data.cover_image_url || undefined,
      quoteText: data.quote_text || undefined,
      pageNumber: data.page_number || undefined,
      recommendationText: data.recommendation_text || undefined,
      rating: data.rating || undefined,
      upvotesCount: 0,
      commentsCount: 0,
      bookmarksCount: 0,
      isUpvoted: false,
      isSaved: false,
      postType: data.post_type,
      createdAt: data.created_at,
    };
  },

  /**
   * Toggle upvote for a post in Supabase
   */
  async toggleUpvote(postId: string, userId: string): Promise<{ isUpvoted: boolean }> {
    if (!isSupabaseConfigured()) {
      return { isUpvoted: false };
    }

    // Check if currently upvoted
    const { data: existing } = await supabase
      .from('post_upvotes')
      .select('id')
      .eq('post_id', postId)
      .eq('user_id', userId)
      .maybeSingle();

    if (existing) {
      // Remove upvote
      await supabase
        .from('post_upvotes')
        .delete()
        .eq('post_id', postId)
        .eq('user_id', userId);
      return { isUpvoted: false };
    } else {
      // Add upvote
      await supabase
        .from('post_upvotes')
        .insert({ post_id: postId, user_id: userId });
      return { isUpvoted: true };
    }
  },

  /**
   * Toggle bookmark/saved status for a post in Supabase
   */
  async toggleSavePost(postId: string, userId: string): Promise<{ isSaved: boolean }> {
    if (!isSupabaseConfigured()) {
      return { isSaved: false };
    }

    const { data: existing } = await supabase
      .from('saved_posts')
      .select('id')
      .eq('post_id', postId)
      .eq('user_id', userId)
      .maybeSingle();

    if (existing) {
      await supabase
        .from('saved_posts')
        .delete()
        .eq('post_id', postId)
        .eq('user_id', userId);
      return { isSaved: false };
    } else {
      await supabase
        .from('saved_posts')
        .insert({ post_id: postId, user_id: userId });
      return { isSaved: true };
    }
  },

  /**
   * Subscribe to live Realtime updates on posts table
   */
  subscribeToFeed(onInsertOrUpdate: () => void) {
    if (!isSupabaseConfigured()) return { unsubscribe: () => {} };

    const channel = supabase
      .channel('public:posts')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'posts' },
        () => {
          onInsertOrUpdate();
        }
      )
      .subscribe();

    return {
      unsubscribe: () => {
        supabase.removeChannel(channel);
      },
    };
  },

  /**
   * Delete a post authored by the user from Supabase
   */
  async deletePost(postId: string, userId: string): Promise<boolean> {
    if (!isSupabaseConfigured()) {
      return true;
    }

    const { error } = await supabase
      .from('posts')
      .delete()
      .eq('id', postId)
      .eq('user_id', userId);

    if (error) {
      console.warn('Failed to delete post from Supabase:', error.message);
      throw error;
    }

    return true;
  },

  /**
   * Fetch comments for a specific reading post.
   */
  async getPostComments(postId: string): Promise<PostComment[]> {
    if (!isSupabaseConfigured() || !postId) return [];

    const { data, error } = await supabase
      .from('post_comments')
      .select(`
        id,
        post_id,
        user_id,
        comment_text,
        created_at,
        profiles:user_id (
          username,
          full_name,
          avatar_url
        )
      `)
      .eq('post_id', postId)
      .order('created_at', { ascending: true });

    if (error) {
      console.warn('Failed to load post comments:', error.message);
      throw error;
    }

    return (data || []).map((row: any): PostComment => {
      const profile = row.profiles;
      return {
        id: row.id,
        postId: row.post_id,
        userId: row.user_id,
        authorName: profile?.full_name || profile?.username || 'Reader',
        authorAvatar: profile?.avatar_url || DEFAULT_USER_AVATAR,
        commentText: row.comment_text,
        timeAgo: formatTimeAgo(row.created_at),
        createdAt: row.created_at,
      };
    });
  },

  /**
   * Add a comment to a reading post in Supabase.
   */
  async addPostComment(postId: string, userId: string, commentText: string): Promise<PostComment> {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase is not configured');
    }

    const cleanText = commentText.trim();
    const { data, error } = await supabase
      .from('post_comments')
      .insert({
        post_id: postId,
        user_id: userId,
        comment_text: cleanText,
      })
      .select(`
        id,
        post_id,
        user_id,
        comment_text,
        created_at,
        profiles:user_id (
          username,
          full_name,
          avatar_url
        )
      `)
      .single();

    if (error) {
      console.warn('Failed to post comment:', error.message);
      throw error;
    }

    const profile = (data as any).profiles;
    return {
      id: data.id,
      postId: data.post_id,
      userId: data.user_id,
      authorName: profile?.full_name || profile?.username || 'You',
      authorAvatar: profile?.avatar_url || DEFAULT_USER_AVATAR,
      commentText: data.comment_text,
      timeAgo: 'Just now',
      createdAt: data.created_at,
    };
  },

  /**
   * Delete a comment owned by the current user.
   */
  async deletePostComment(commentId: string, userId: string): Promise<boolean> {
    if (!isSupabaseConfigured()) return true;

    const { error } = await supabase
      .from('post_comments')
      .delete()
      .eq('id', commentId)
      .eq('user_id', userId);

    if (error) {
      console.warn('Failed to delete comment:', error.message);
      throw error;
    }
    return true;
  },
};
