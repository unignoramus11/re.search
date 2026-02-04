"use client";

import { toast } from "sonner";
import {
  useQuery,
  useMutation,
  useQueryClient,
  useInfiniteQuery,
} from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useParams, useRouter } from "next/navigation";
import {
  Loader2,
  ArrowLeft,
  Users,
  Plus,
  LogOut,
  Shield,
  Settings,
  X,
  Share2,
  Filter,
} from "lucide-react";
import { CommunityPostCard } from "@/components/community/CommunityPostCard";
import { useState, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { DISCUSSION_TYPES } from "@/lib/constants";

interface Community {
  id: number;
  name: string;
  display_name: string;
  description: string;
  member_count: number;
  research_field: string;
  color?: string;
}

interface Discussion {
  id: number;
  title: string;
  content: string;
  author_username: string;
  community_name: string;
  upvotes: number;
  downvotes: number;
  user_vote?: "up" | "down" | null;
  discussion_type: string;
  reply_count: number;
  created_at: string;
}

interface Member {
  id: number;
  username: string;
  full_name?: string;
  profile_pic?: string;
  role: string;
  joined_at: string;
}

export default function CommunityDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const communityName = params.name as string;
  const [sortBy, setSortBy] = useState("new");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);
  const [isMember, setIsMember] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        filterRef.current &&
        !filterRef.current.contains(event.target as Node)
      ) {
        setShowFilters(false);
      }
    }

    if (showFilters) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showFilters]);

  // Check if user is logged in
  useEffect(() => {
    const token = localStorage.getItem("token");
    setIsLoggedIn(!!token);
  }, []);

  // Get current user profile to check if super_admin
  const { data: userProfile } = useQuery({
    queryKey: ["user-profile"],
    queryFn: () => api.users.getProfile(),
    enabled: isLoggedIn,
  });

  useEffect(() => {
    if (userProfile) {
      setIsSuperAdmin(
        userProfile.role === "super_admin" || userProfile.role === "admin",
      );
    }
  }, [userProfile]);

  // Fetch community by name
  const { data: community, isLoading: loadingCommunity } = useQuery<Community>({
    queryKey: ["community", communityName],
    queryFn: () => api.communities.getById(communityName),
    enabled: !!communityName,
  });

  const {
    data: discussionsData,
    isLoading: loadingDiscussions,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["discussions", community?.id, sortBy],
    queryFn: ({ pageParam = 0 }) => {
      const offset = pageParam as number;
      const limit = offset === 0 ? 1 : 5;
      return api.discussions.getAll(
        community!.id,
        sortBy,
        false,
        limit,
        offset,
      );
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const isFirstPage = allPages.length === 1;
      const expectedLimit = isFirstPage ? 1 : 5;

      if (lastPage.length < expectedLimit) return undefined;

      return allPages.reduce((total, page) => total + page.length, 0);
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const discussions = discussionsData?.pages.flatMap((p) => p) || [];

  // Deduplicate discussions by ID to prevent key collisions
  const uniqueDiscussions = Array.from(
    new Map(discussions.map((item) => [item.id, item])).values(),
  );

  // Logic-based preemptive loading
  const observer = useRef<IntersectionObserver | null>(null);

  // Callback ref to attach to the sentinel element
  const lastPostElementRef = (node: HTMLDivElement) => {
    if (loadingDiscussions || isFetchingNextPage) return;

    if (observer.current) observer.current.disconnect();

    observer.current = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && hasNextPage) {
        fetchNextPage();
      }
    });

    if (node) observer.current.observe(node);
  };

  // Check membership status
  const { data: membershipData } = useQuery({
    queryKey: ["membership", community?.id],
    queryFn: () => api.communities.checkMembership(community!.id),
    enabled: !!community?.id && isLoggedIn,
  });

  // Get members for admin panel
  const { data: members, refetch: refetchMembers } = useQuery<Member[]>({
    queryKey: ["community-members", community?.id],
    queryFn: () => api.communities.getMembers(community!.id),
    enabled: !!community?.id && showMembers,
  });

  // Get user's role in my-communities
  const { data: myCommunities } = useQuery({
    queryKey: ["my-communities"],
    queryFn: () => api.communities.getMy(),
    enabled: isLoggedIn,
  });

  useEffect(() => {
    if (myCommunities && community) {
      const thisCommunity = myCommunities.find(
        (c: any) => c.id === community.id,
      );
      if (thisCommunity) {
        setUserRole(thisCommunity.user_role);
      }
    }
  }, [myCommunities, community]);

  useEffect(() => {
    if (membershipData) {
      setIsMember(membershipData.is_member);
    }
  }, [membershipData]);

  // Role update mutation
  const updateRoleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: number; role: string }) =>
      api.communities.updateMemberRole(community!.id, userId, role),
    onSuccess: () => {
      refetchMembers();
      queryClient.invalidateQueries({ queryKey: ["my-communities"] });
    },
    onError: (error: any) => {
      console.error("Failed to update role:", error);
      alert(error.message || "Failed to update role");
    },
  });

  // Join mutation
  const joinMutation = useMutation({
    mutationFn: () => api.communities.join(community!.id),
    onSuccess: () => {
      setIsMember(true);
      queryClient.invalidateQueries({ queryKey: ["community", communityName] });
      queryClient.invalidateQueries({
        queryKey: ["membership", community?.id],
      });
    },
    onError: (error: any) => {
      console.error("Failed to join:", error);
      if (error.message?.includes("401")) {
        router.push("/auth");
      }
    },
  });

  // Leave mutation
  const leaveMutation = useMutation({
    mutationFn: () => api.communities.leave(community!.id),
    onSuccess: () => {
      setIsMember(false);
      queryClient.invalidateQueries({ queryKey: ["community", communityName] });
      queryClient.invalidateQueries({
        queryKey: ["membership", community?.id],
      });
    },
    onError: (error: any) => {
      console.error("Failed to leave:", error);
    },
  });

  const handleShare = async () => {
    // Get base path from current URL (e.g., /Re.Search from /Re.Search/community/h/...)
    const pathMatch = window.location.pathname.match(/^(\/[^/]+)/);
    const basePath = pathMatch ? pathMatch[1] : "";
    const shareUrl = `${window.location.origin}${basePath}/community/h/${communityName}`;

    // Helper function to copy using legacy method
    const copyToClipboardLegacy = (text: string): boolean => {
      const textArea = document.createElement("textarea");
      textArea.value = text;
      textArea.style.position = "fixed";
      textArea.style.left = "-9999px";
      textArea.style.top = "-9999px";
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try {
        const success = document.execCommand("copy");
        document.body.removeChild(textArea);
        return success;
      } catch (err) {
        document.body.removeChild(textArea);
        return false;
      }
    };

    // Try Web Share API first (requires HTTPS)
    if (navigator.share) {
      try {
        await navigator.share({
          title: community?.display_name || communityName,
          text: community?.description || `Check out h/${communityName}`,
          url: shareUrl,
        });
        return;
      } catch (err: any) {
        if (err?.name === "AbortError") return;
      }
    }

    // Try modern clipboard API
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Link copied to clipboard");
      return;
    } catch (err) {
      // Fall through to legacy method
    }

    // Legacy clipboard method
    if (copyToClipboardLegacy(shareUrl)) {
      toast.success("Link copied to clipboard");
    }
  };

  const handleJoinLeave = () => {
    if (!isLoggedIn) {
      router.push("/auth");
      return;
    }

    if (isMember) {
      leaveMutation.mutate();
    } else {
      joinMutation.mutate();
    }
  };

  const handleCreatePost = () => {
    if (!isLoggedIn) {
      router.push("/auth");
      return;
    }
    router.push(`/community/h/${communityName}/new`);
  };

  if (loadingCommunity) {
    return (
      <div className="flex justify-center py-20 bg-black min-h-full">
        <Loader2 className="w-8 h-8 animate-spin text-neutral-500" />
      </div>
    );
  }

  if (!community) {
    return <div className="text-white p-10">Community not found</div>;
  }

  const filteredDiscussions = uniqueDiscussions?.filter(
    (post) => !selectedTag || post.discussion_type === selectedTag,
  );

  return (
    <div className="min-h-full bg-black pb-24">
      {/* Header */}
      <div
        className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-lg border-b border-neutral-800 transition-colors duration-300"
        style={
          community.color
            ? {
                backgroundColor: community.color,
                borderColor: "rgba(255,255,255,0.1)",
              }
            : undefined
        }
      >
        <div className="px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="text-white hover:bg-white/10 p-1.5 rounded-full transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h1 className="font-bold text-white text-base">
              {community.display_name}
            </h1>
            <p className="text-xs text-neutral-500">h/{community.name}</p>
          </div>
          <button
            onClick={handleShare}
            className="text-white hover:bg-white/10 p-1.5 rounded-full transition-colors"
            title="Share community"
          >
            <Share2 className="w-5 h-5" />
          </button>
          <button
            onClick={handleJoinLeave}
            disabled={joinMutation.isPending || leaveMutation.isPending}
            className={cn(
              "font-bold px-4 py-1.5 rounded-full text-sm transition-colors flex items-center gap-1.5",
              isMember
                ? "bg-neutral-700 text-white hover:bg-red-600"
                : "bg-white text-black hover:bg-white/90",
              (joinMutation.isPending || leaveMutation.isPending) &&
                "opacity-50",
            )}
          >
            {joinMutation.isPending || leaveMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isMember ? (
              <>
                <LogOut className="w-3.5 h-3.5" />
                Leave
              </>
            ) : (
              "Join"
            )}
          </button>
        </div>
      </div>

      {/* Community Info */}
      <div className="px-4 py-4 border-b border-neutral-800 bg-neutral-900/30">
        <p className="text-sm text-white/80 leading-relaxed mb-3">
          {community.description}
        </p>

        {/* User Role Text */}
        {(userRole || isSuperAdmin) && (
          <p className="text-xs font-medium text-neutral-400 mb-2">
            You are a{" "}
            <span
              className={cn(
                "text-white",
                userRole === "admin" || isSuperAdmin
                  ? "text-purple-400"
                  : userRole === "moderator"
                    ? "text-green-400"
                    : "text-neutral-300",
              )}
            >
              {(userRole || (isSuperAdmin ? "SUPER ADMIN" : "")).toUpperCase()}
            </span>{" "}
            for this community
          </p>
        )}

        <div className="flex items-center gap-4 text-xs text-neutral-400">
          <div className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            <span>{community.member_count.toLocaleString()} members</span>
          </div>
          <span className="w-1 h-1 rounded-full bg-neutral-700" />
          <span className="px-2.5 py-1 bg-neutral-800 rounded-md text-neutral-300 font-medium border border-neutral-700/50">
            {community.research_field}
          </span>

          {(userRole === "admin" ||
            userRole === "moderator" ||
            isSuperAdmin) && (
            <>
              <span className="w-1 h-1 rounded-full bg-neutral-700" />
              <button
                onClick={() => setShowMembers(!showMembers)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors border border-neutral-700/50"
              >
                <Settings className="w-3.5 h-3.5" />
                Manage
              </button>
            </>
          )}
        </div>
      </div>

      {/* Members Management Panel (for admins/mods/super admins) */}
      {showMembers &&
        (userRole === "admin" || userRole === "moderator" || isSuperAdmin) && (
          <div className="px-4 py-4 border-b border-neutral-800 bg-neutral-900/50">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Shield className="w-4 h-4 text-green-400" />
                Member Management
              </h3>
              <button
                onClick={() => setShowMembers(false)}
                className="text-neutral-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {members?.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between bg-neutral-800/50 rounded-lg px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-500 to-pink-500 flex items-center justify-center text-white text-xs font-bold">
                      {member.username[0].toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm text-white">{member.username}</p>
                      <p className="text-xs text-neutral-500">
                        {member.full_name || "Member"}
                      </p>
                    </div>
                  </div>

                  {userRole === "admin" || isSuperAdmin ? (
                    <select
                      value={member.role}
                      onChange={(e) =>
                        updateRoleMutation.mutate({
                          userId: member.id,
                          role: e.target.value,
                        })
                      }
                      disabled={updateRoleMutation.isPending}
                      className="bg-neutral-700 border border-neutral-600 rounded px-2 py-1 text-xs text-white"
                    >
                      <option value="member">Member</option>
                      <option value="moderator">Moderator</option>
                      <option value="admin">Admin</option>
                    </select>
                  ) : (
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full text-xs",
                        member.role === "admin"
                          ? "bg-blue-500/30 text-blue-300"
                          : member.role === "moderator"
                            ? "bg-green-500/30 text-green-300"
                            : "bg-neutral-600 text-neutral-300",
                      )}
                    >
                      {member.role}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

      {/* Sort Controls + Create Post */}
      <div className="sticky top-[52px] z-10 bg-black/95 backdrop-blur border-b border-neutral-800 px-4 py-2 flex items-center gap-2">
        <div className="flex gap-2">
          {["new", "top", "hot"].map((sort) => (
            <button
              key={sort}
              onClick={() => setSortBy(sort)}
              className={cn(
                "px-3 py-1.5 rounded-full text-sm font-medium transition-colors capitalize",
                sortBy === sort
                  ? "bg-white text-black"
                  : "text-neutral-400 hover:bg-neutral-800",
              )}
            >
              {sort}
            </button>
          ))}
        </div>

        <button
          onClick={handleCreatePost}
          className="ml-auto bg-orange-500 hover:bg-orange-600 text-white px-3 py-1.5 rounded-full text-sm font-medium transition-colors flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          Post
        </button>
      </div>

      {/* Floating Filter Button */}
      <div
        ref={filterRef}
        className="fixed bottom-24 right-4 z-40 flex flex-col items-end gap-2"
      >
        {showFilters && (
          <div className="bg-neutral-900/95 backdrop-blur border border-neutral-800 p-2 rounded-xl shadow-2xl flex flex-col gap-1.5 min-w-[140px] animate-in slide-in-from-bottom-2 fade-in duration-200">
            <button
              onClick={() => {
                setSelectedTag(null);
                setShowFilters(false);
              }}
              className={cn(
                "px-3 py-2 rounded-lg text-sm font-medium transition-colors text-left w-full hover:bg-neutral-800",
                !selectedTag ? "bg-white/10 text-white" : "text-neutral-400",
              )}
            >
              All Posts
            </button>
            {DISCUSSION_TYPES.map((type: any) => (
              <button
                key={type.value}
                onClick={() => {
                  setSelectedTag(
                    type.value === selectedTag ? null : type.value,
                  );
                  setShowFilters(false);
                }}
                className={cn(
                  "px-3 py-2 rounded-lg text-sm font-medium transition-colors text-left w-full hover:bg-neutral-800",
                  selectedTag === type.value
                    ? "bg-white/10 text-white"
                    : "text-neutral-400",
                )}
              >
                {type.label}
              </button>
            ))}
          </div>
        )}
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={cn(
            "p-3 rounded-full shadow-lg transition-all active:scale-95 border",
            selectedTag || showFilters
              ? "bg-white text-black border-white"
              : "bg-neutral-900 text-white border-neutral-800 hover:bg-neutral-800",
          )}
        >
          {showFilters ? (
            <X className="w-6 h-6" />
          ) : (
            <Filter className="w-6 h-6" />
          )}
        </button>
      </div>

      {/* Posts */}
      <div className="p-2 sm:p-4 max-w-2xl mx-auto">
        {loadingDiscussions ? (
          <div className="flex justify-center py-10">
            <Loader2 className="w-8 h-8 animate-spin text-neutral-500" />
          </div>
        ) : (
          <div className="space-y-3">
            {uniqueDiscussions?.map((post, index) => {
              const isSentinel =
                index === Math.max(0, uniqueDiscussions.length - 2);
              return (
                <div key={post.id} ref={isSentinel ? lastPostElementRef : null}>
                  <CommunityPostCard
                    id={post.id}
                    title={post.title}
                    content={post.content}
                    author={post.author_username}
                    communityName={post.community_name}
                    upvotes={post.upvotes}
                    downvotes={post.downvotes}
                    userVote={post.user_vote}
                    discussionType={post.discussion_type}
                    commentsCount={post.reply_count}
                    createdAt={post.created_at}
                    communityColor={community.color}
                  />
                </div>
              );
            })}

            {!filteredDiscussions?.length && (
              <div className="text-center py-20 text-neutral-500">
                <p>
                  No discussions found
                  {selectedTag
                    ? ` for ${DISCUSSION_TYPES.find((t) => t.value === selectedTag)?.label}`
                    : ""}
                  .
                </p>
                <button
                  onClick={handleCreatePost}
                  className="mt-4 bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-full text-sm font-medium transition-colors"
                >
                  Create the first post
                </button>
              </div>
            )}

            {/* Loading Spinner for next page */}
            {(hasNextPage || isFetchingNextPage) && (
              <div className="py-4 flex justify-center">
                {isFetchingNextPage && (
                  <Loader2 className="w-6 h-6 animate-spin text-neutral-500" />
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
