// API base URL - uses NEXT_PUBLIC_BASE_PATH for reverse proxy support
// API paths in this file already include /api/ prefix (e.g., /api/auth/token)
// So we just need the base path prefix (e.g., /re.search) to make /re.search/api/auth/token
const API_BASE_URL = process.env.NEXT_PUBLIC_BASE_PATH || "";

// Get base URL for sharing links (uses current window location)
export function getShareBaseUrl(): string {
  if (typeof window === "undefined") return "";
  // Returns the origin + pathname base, e.g., "https://something.iiit.ac.in/re.search"
  const pathname = window.location.pathname;
  const match = pathname.match(/^(\/[^/]+)/);
  const basePath = match ? match[1] : "";
  return `${window.location.origin}${basePath}`;
}

// Types for API responses
interface Category {
  code: string;
  name: string;
}

interface Lab {
  id: number;
  code: string;
  name: string;
  description: string | null;
  field_of_study: string;
  website: string | null;
  image_url: string | null;
}

interface ScanCategoriesRequest {
  papers_per_category?: number;
  days_back?: number;
  create_posts?: boolean;
  create_reels?: boolean;
}

interface ScanCategoriesResponse {
  success: boolean;
  papers_added: number;
  papers_skipped: number;
  posts_created: number;
  reels_created: number;
  message: string;
}

interface AddPaperRequest {
  arxiv_id: string;
  lab_code?: string;
  create_post?: boolean;
  create_reel?: boolean;
  create_podcast?: boolean;
}

interface AddPaperResponse {
  success: boolean;
  paper_id: number | null;
  paper_uuid: string | null;
  post_id: number | null;
  reel_id: number | null;
  podcast_id: number | null;
  message: string;
}

interface LikeResponse {
  success: boolean;
  like_count: number;
  user_liked: boolean;
  message: string;
}

interface ReelInteractionResponse {
  success: boolean;
  like_count: number;
  dislike_count: number;
  user_interaction: string | null;
  message: string;
}

class ApiClient {
  private getAuthHeaders() {
    if (typeof window === "undefined") return {};
    const token = localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
  ): Promise<T> {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...this.getAuthHeaders(),
        ...options.headers,
      } as HeadersInit,
    });

    if (!response.ok) {
      if (response.status === 401) {
        // Clear token and redirect to auth if unauthorized
        if (typeof window !== "undefined") {
          localStorage.removeItem("token");
          // Only redirect if not already on auth page to avoid loops
          if (!window.location.pathname.endsWith("/auth/")) {
            // Get base path from current URL to preserve host:port
            const pathMatch = window.location.pathname.match(/^(\/[^/]+)/);
            const basePath = pathMatch ? pathMatch[1] : "";
            window.location.href = `${window.location.origin}${basePath}/auth/`;
          }
        }
      }
      let errorMessage = response.statusText;
      try {
        const errorData = await response.json();
        errorMessage = errorData.detail || errorData.message || errorMessage;
      } catch (e) {
        // Ignore JSON parse error
      }
      throw new Error(errorMessage);
    }

    return response.json();
  }

  // Auth endpoints
  async getCurrentUser() {
    return this.request<any>("/api/auth/me");
  }

  async login(username: string, password: string) {
    const formData = new URLSearchParams();
    formData.append("username", username);
    formData.append("password", password);

    const response = await fetch(`${API_BASE_URL}/api/auth/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formData,
    });

    if (!response.ok) {
      throw new Error("Login failed");
    }

    return response.json();
  }

  async register(
    username: string,
    email: string,
    password: string,
    full_name?: string,
  ) {
    return this.request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username, email, password, full_name }),
    });
  }

  // Feed endpoints
  feed = {
    getPosts: (
      limit: number = 10,
      offset: number = 0,
      excludeViewed: boolean = true,
    ) =>
      this.request<any[]>(
        `/api/feed/posts?limit=${limit}&offset=${offset}&exclude_viewed=${excludeViewed}`,
      ),
    getPostById: (postId: number) =>
      this.request<any>(`/api/feed/posts/${postId}`),
    getPersonalized: (
      userId?: number,
      limit: number = 10,
      offset: number = 0,
    ) =>
      this.request<any[]>(
        `/api/feed/personalized${userId ? `?user_id=${userId}` : "?"}&limit=${limit}&offset=${offset}`,
      ),
    getReels: () => this.request<any[]>("/api/feed/reels"),
    markPostViewed: (postId: number) =>
      this.request(`/api/feed/posts/${postId}/view`, {
        method: "POST",
      }),
  };

  // Post Like/Unlike endpoints (with user interaction tracking)
  async likePost(postId: number): Promise<LikeResponse> {
    return this.request(`/api/feed/posts/${postId}/like`, {
      method: "POST",
    });
  }

  async unlikePost(postId: number): Promise<LikeResponse> {
    return this.request(`/api/feed/posts/${postId}/unlike`, {
      method: "POST",
    });
  }

  async checkPostLiked(postId: number): Promise<{ liked: boolean }> {
    return this.request(`/api/feed/posts/${postId}/liked`);
  }

  async getUserLikedPosts(userId: number): Promise<any[]> {
    return this.request(`/api/feed/user/${userId}/liked-posts`);
  }

  async getUserCategoryInterests(
    userId: number,
  ): Promise<{ user_id: number; interests: Record<string, number> }> {
    return this.request(`/api/feed/user/${userId}/category-interests`);
  }

  // Reels endpoints (with like/dislike interaction tracking)
  reels = {
    getAll: () => this.request<any[]>("/api/feed/reels"),
    list: (status?: string, limit?: number, offset?: number) =>
      this.request<{ reels: any[]; total: number }>(
        `/api/reels?${status ? `status=${status}&` : ""}${limit ? `limit=${limit}&` : ""}${offset ? `offset=${offset}` : ""}`,
      ),
    getById: (reelId: number) => this.request<any>(`/api/reels/${reelId}`),
    generate: (arxivId: string, generationMode: string = "idea") =>
      this.request(`/api/reels/generate`, {
        method: "POST",
        body: JSON.stringify({
          arxiv_id: arxivId,
          generation_mode: generationMode,
        }),
      }),
    markViewed: (reelId: number) =>
      this.request(`/api/reels/${reelId}/view`, {
        method: "POST",
      }),
    like: (reelId: number, userId?: number): Promise<ReelInteractionResponse> =>
      this.request(
        `/api/reels/${reelId}/like${userId ? `?user_id=${userId}` : ""}`,
        {
          method: "POST",
        },
      ),
    dislike: (
      reelId: number,
      userId?: number,
    ): Promise<ReelInteractionResponse> =>
      this.request(
        `/api/reels/${reelId}/dislike${userId ? `?user_id=${userId}` : ""}`,
        {
          method: "POST",
        },
      ),
    removeInteraction: (
      reelId: number,
      userId?: number,
    ): Promise<ReelInteractionResponse> =>
      this.request(
        `/api/reels/${reelId}/interaction${userId ? `?user_id=${userId}` : ""}`,
        {
          method: "DELETE",
        },
      ),
    getInteraction: (
      reelId: number,
      userId?: number,
    ): Promise<{ interaction: string | null }> =>
      this.request(
        `/api/reels/${reelId}/interaction${userId ? `?user_id=${userId}` : ""}`,
      ),
    delete: (reelId: number) =>
      this.request(`/api/reels/${reelId}`, { method: "DELETE" }),
  };

  // Labs endpoints
  labs = {
    getAll: () => this.request<Lab[]>("/api/labs/"),
    getById: (id: number) => this.request<Lab>(`/api/labs/${id}`),
    getByCode: (code: string) => this.request<Lab>(`/api/labs/code/${code}`),
    getPapers: (id: number) => this.request<any[]>(`/api/labs/${id}/papers`),
    getPapersByCode: (code: string, limit: number = 10, offset: number = 0) =>
      this.request<any[]>(
        `/api/labs/code/${code}/papers?limit=${limit}&offset=${offset}`,
      ),
  };

  // ArXiv endpoints (with new scan and add paper endpoints)
  arxiv = {
    search: (query: string, maxResults: number = 10) =>
      this.request<any[]>(
        `/api/arxiv/search?query=${encodeURIComponent(query)}&max_results=${maxResults}`,
      ),
    getTrending: (category: string, maxResults: number = 10) =>
      this.request<any[]>(
        `/api/arxiv/trending?category=${encodeURIComponent(category)}&max_results=${maxResults}`,
      ),
    getPapersFromDb: (category?: string, limit: number = 12) =>
      this.request<any[]>(
        `/api/arxiv/papers/from-db?${category ? `category=${encodeURIComponent(category)}&` : ""}limit=${limit}`,
      ),
    getPaperDetails: (arxivId: string) =>
      this.request<any>(`/api/arxiv/paper/${arxivId}`),
    getCategories: () => this.request<Category[]>("/api/arxiv/categories"),

    // New: Scan all categories for papers from last N days
    scanCategories: (
      request: ScanCategoriesRequest = {},
    ): Promise<ScanCategoriesResponse> =>
      this.request("/api/arxiv/scan-categories", {
        method: "POST",
        body: JSON.stringify(request),
      }),

    // New: Add a specific paper by arXiv ID
    addPaper: (request: AddPaperRequest): Promise<AddPaperResponse> =>
      this.request("/api/arxiv/add-paper", {
        method: "POST",
        body: JSON.stringify(request),
      }),

    generatePost: (arxivId: string, numSlides: number = 3) =>
      this.request(
        `/api/arxiv/generate-post?arxiv_id=${arxivId}&num_slides=${numSlides}`,
        {
          method: "POST",
        },
      ),
    populateFeed: (category: string = "cs.AI", maxPapers: number = 5) =>
      this.request(
        `/api/arxiv/populate-feed?category=${encodeURIComponent(category)}&max_papers=${maxPapers}`,
        {
          method: "POST",
        },
      ),

    // Carousel generation endpoints
    generateCarousel: (arxivUrl: string, outputDir?: string) =>
      this.request<{
        success: boolean;
        message: string;
        carousel_json?: {
          slides: Array<{ type: string; text: string; image_url?: string }>;
          metadata: {
            arxiv_id: string;
            title: string;
            authors: string;
            published: string;
            url: string;
          };
        };
        slide_images?: string[];
        carousel_json_path?: string;
        output_dir?: string;
        error?: string;
      }>("/api/arxiv/generate-carousel", {
        method: "POST",
        body: JSON.stringify({ arxiv_url: arxivUrl, output_dir: outputDir }),
      }),

    // Create carousel post (complete pipeline)
    createCarouselPost: (
      arxivUrl: string,
      labCode: string = "EXT",
      userId?: number,
    ) =>
      this.request<{
        success: boolean;
        message: string;
        paper_id?: number;
        paper_uuid?: string;
        post_id?: number;
        carousel_json?: {
          slides: Array<{ type: string; text: string; image_url?: string }>;
          metadata: any;
        };
        output_dir?: string;
        error?: string;
      }>("/api/arxiv/create-carousel-post", {
        method: "POST",
        body: JSON.stringify({
          arxiv_url: arxivUrl,
          lab_code: labCode,
          user_id: userId,
        }),
      }),
  };

  // Podcast endpoints
  podcasts = {
    getAll: (search?: string, limit: number = 50, offset: number = 0) =>
      this.request<any[]>(
        `/api/podcast/episodes?limit=${limit}&offset=${offset}${search ? `&search=${encodeURIComponent(search)}` : ""}`,
      ),
    getById: (podcastId: number) =>
      this.request<any>(`/api/podcast/${podcastId}`),
    generate: (arxivId: string) =>
      this.request(`/api/podcast/generate-from-arxiv`, {
        method: "POST",
        body: JSON.stringify({ arxiv_id: arxivId }),
      }),
    searchPapers: (query: string, maxResults: number = 10) =>
      this.request<any[]>(
        `/api/podcast/search-papers?query=${encodeURIComponent(query)}&max_results=${maxResults}`,
      ),
    delete: (podcastId: number) =>
      this.request(`/api/podcast/episodes/${podcastId}`, {
        method: "DELETE",
      }),
    update: (podcastId: number, data: any) =>
      this.request(`/api/podcast/episodes/${podcastId}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
  };

  // Community endpoints
  communities = {
    getAll: (
      joinedOnly?: boolean,
      search?: string,
      limit: number = 50,
      skip: number = 0,
    ) =>
      this.request<any[]>(
        `/api/community/communities?limit=${limit}&skip=${skip}${joinedOnly ? "&joined_only=true" : ""}${search ? `&search=${encodeURIComponent(search)}` : ""}`,
      ),
    getMy: () => this.request<any[]>("/api/community/my-communities"),
    getPinned: () => this.request<any[]>("/api/community/pinned"),
    getById: (id: string | number) =>
      this.request<any>(`/api/community/communities/${id}`),
    create: (data: {
      name: string;
      display_name: string;
      description: string;
      research_field?: string;
    }) =>
      this.request("/api/community/communities", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    delete: (id: number) =>
      this.request(`/api/community/communities/${id}`, {
        method: "DELETE",
      }),
    join: (communityId: number) =>
      this.request(`/api/community/communities/${communityId}/join`, {
        method: "POST",
      }),
    leave: (communityId: number) =>
      this.request(`/api/community/communities/${communityId}/leave`, {
        method: "POST",
      }),
    pin: (communityName: string) =>
      this.request(`/api/community/h/${communityName}/pin`, {
        method: "POST",
      }),
    unpin: (communityName: string) =>
      this.request(`/api/community/h/${communityName}/unpin`, {
        method: "POST",
      }),
    getMembers: (communityId: number) =>
      this.request<any[]>(`/api/community/communities/${communityId}/members`),
    checkMembership: (communityId: number) =>
      this.request<{ is_member: boolean }>(
        `/api/community/communities/${communityId}/membership`,
      ),
    updateMemberRole: (communityId: number, userId: number, role: string) =>
      this.request(
        `/api/community/communities/${communityId}/members/${userId}/role?role=${role}`,
        {
          method: "PUT",
        },
      ),
  };

  // Stories endpoints
  stories = {
    getRecent: () => this.request<any[]>("/api/feed/stories"),
  };

  // Discussion endpoints
  discussions = {
    getAll: (
      communityId?: number,
      sortBy: string = "new",
      joinedOnly: boolean = false,
      limit: number = 10,
      offset: number = 0,
    ) =>
      this.request<any[]>(
        `/api/community${communityId ? `/communities/${communityId}` : ""}/discussions?sort_by=${sortBy}${joinedOnly ? "&joined_only=true" : ""}&limit=${limit}&offset=${offset}`,
      ),
    getById: (id: number) => this.request(`/api/community/discussions/${id}`),
    create: (communityId: number, data: any) =>
      this.request(`/api/community/communities/${communityId}/discussions`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    vote: (id: number, type: "up" | "down") =>
      this.request(`/api/community/discussions/${id}/vote?vote_type=${type}`, {
        method: "POST",
      }),
    removeVote: (id: number) =>
      this.request(`/api/community/discussions/${id}/vote`, {
        method: "DELETE",
      }),
  };

  replies = {
    getForDiscussion: (discussionId: number) =>
      this.request<any[]>(`/api/community/discussions/${discussionId}/replies`),
    create: (discussionId: number, content: string, parentReplyId?: number) =>
      this.request(`/api/community/discussions/${discussionId}/replies`, {
        method: "POST",
        body: JSON.stringify({
          content,
          parent_reply_id: parentReplyId || null,
        }),
      }),
    delete: (replyId: number) =>
      this.request(`/api/community/replies/${replyId}`, {
        method: "DELETE",
      }),
  };

  // Moderation endpoints
  moderation = {
    moderateDiscussion: (
      discussionId: number,
      action: string,
      reason?: string,
    ) =>
      this.request(`/api/community/discussions/${discussionId}/moderate`, {
        method: "POST",
        body: JSON.stringify({ action, reason }),
      }),
  };

  // User endpoints
  users = {
    getProfile: () => this.request<any>("/api/auth/me"),
    getProfileByUsername: (username: string) =>
      this.request<any>(`/api/users/profile/${username}`),
    updateProfile: (data: any) =>
      this.request("/api/users/me", {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    follow: (userId: number, relationshipType?: string) =>
      this.request("/api/users/follow", {
        method: "POST",
        body: JSON.stringify({
          user_id: userId,
          relationship_type: relationshipType || "general",
        }),
      }),
    unfollow: (userId: number) =>
      this.request(`/api/users/unfollow/${userId}`, {
        method: "DELETE",
      }),
    getFollowers: (userId: number) =>
      this.request<any[]>(`/api/users/${userId}/followers`),
    getFollowing: (userId: number) =>
      this.request<any[]>(`/api/users/${userId}/following`),
  };

  // Unified Search
  search = {
    all: (query: string, limit: number = 10, offset: number = 0, category?: string) =>
      this.request<{
        query: string;
        posts: any[];
        reels: any[];
        podcasts: any[];
        users: any[];
        communities: any[];
        discussions: any[];
      }>(`/api/search?q=${encodeURIComponent(query)}&limit=${limit}&offset=${offset}${category ? `&category=${category}` : ""}`),
  };

  // Admin endpoints (super_admin only)
  admin = {
    getStats: () => this.request<any>("/api/admin/stats"),
    getPapers: (
      skip: number = 0,
      limit: number = 50,
      search?: string,
    ) =>
      this.request<any[]>(
        `/api/admin/papers?skip=${skip}&limit=${limit}${search ? `&search=${encodeURIComponent(search)}` : ""}`,
      ),
    getLabs: () => this.request<any[]>("/api/admin/labs"),
    updatePaperLab: (paperId: number, labId: number) =>
      this.request(`/api/admin/papers/${paperId}/lab?lab_id=${labId}`, {
        method: "PUT",
      }),
    addPaperByArxiv: (arxivId: string, labCode: string = "EXT") =>
      this.request<{
        success: boolean;
        paper_id: number | null;
        paper_uuid: string | null;
        post_id: number | null;
        reel_id: number | null;
        paper_existed: boolean;
        post_existed: boolean;
        reel_existed: boolean;
        message: string;
      }>("/api/arxiv/add-arxiv-link", {
        method: "POST",
        body: JSON.stringify({
          arxiv_link: `https://arxiv.org/abs/${arxivId}`,
          lab_code: labCode,
        }),
      }),
    deletePaper: (paperId: number) =>
      this.request(`/api/admin/papers/${paperId}`, {
        method: "DELETE",
      }),
    getUsers: (skip: number = 0, limit: number = 50, search?: string) =>
      this.request<any[]>(
        `/api/admin/users?skip=${skip}&limit=${limit}${search ? `&search=${encodeURIComponent(search)}` : ""}`,
      ),
    updateUserRole: (userId: number, role: string) =>
      this.request(`/api/admin/users/${userId}/role`, {
        method: "PUT",
        body: JSON.stringify({ role }),
      }),
  };

  // Analytics endpoints (admin only)
  analytics = {
    getSystemStats: () =>
      this.request<{
        total_users: number;
        total_interactions: number;
        total_preferences: number;
        top_categories: Array<{
          category_code: string;
          total_interactions: number;
          unique_users: number;
        }>;
      }>(`/api/analytics/system`),

    getUserStats: (userId: number) =>
      this.request<{
        user_id: number;
        total_interactions: number;
        categories_engaged: number;
        top_categories: Array<{
          category_code: string;
          score: number;
          interaction_count: number;
          percentage: number;
        }>;
      }>(`/api/analytics/user/${userId}`),

    getCategoryLeaderboard: (limit: number = 10) =>
      this.request<
        Array<{
          category_code: string;
          total_interactions: number;
          unique_users: number;
          avg_score_per_user: number;
        }>
      >(`/api/analytics/leaderboard?limit=${limit}`),

    getTopUsers: (limit: number = 10) =>
      this.request<
        Array<{
          user_id: number;
          username: string;
          email: string;
          total_interactions: number;
          categories_engaged: number;
        }>
      >(`/api/analytics/users/top?limit=${limit}`),

    getRecentActivity: (hours: number = 24, limit: number = 50) =>
      this.request<
        Array<{
          user_id: number;
          username: string;
          category_code: string;
          updated_at: string;
        }>
      >(`/api/analytics/activity/recent?hours=${hours}&limit=${limit}`),
  };
}

export const api = new ApiClient();
