"use client";

import { toast } from "sonner";
import {
  useQuery,
  useMutation,
  useQueryClient,
  useInfiniteQuery,
} from "@tanstack/react-query";
import { api, Community, User, MyCommunity } from "@/lib/api";
import { useParams, useRouter } from "next/navigation";
import {
  Loader2,
  ArrowLeft,
  Users,
  Plus,
  LogOut,
  Shield,
  UserCog,
  X,
  Share2,
  Bookmark,
  Filter,
} from "lucide-react";
import { CommunityPostCard } from "@/components/community/CommunityPostCard";
import { AdaHPCGuide } from "@/components/community/AdaHPCGuide";
import { useState, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { DISCUSSION_TYPES } from "@/lib/constants";

const SPECIAL_COMMUNITIES = ["BeginnerTooltips", "beginnertooltips"];

type Member = User & { joined_at: string };

export default function CommunityDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const communityName = params.name as string;
  const [sortBy, setSortBy] = useState("new");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);
  const [isLoggedIn] = useState(() => {
    if (typeof window !== "undefined") {
      return !!localStorage.getItem("token");
    }
    return false;
  });
  const [showMembers, setShowMembers] = useState(false);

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

  const { data: userProfile } = useQuery({
    queryKey: ["user-profile"],
    queryFn: () => api.users.getProfile(),
    enabled: isLoggedIn,
  });

  const isSuperAdmin =
    userProfile?.role === "super_admin" || userProfile?.role === "admin";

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
    queryFn: async ({ pageParam = 0 }) => {
      const offset = pageParam as number;
      const limit = offset === 0 ? 1 : 5;
      const result = await api.discussions.getAll(
        community!.id,
        sortBy,
        false,
        limit,
        offset,
      );
      return result;
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const isFirstPage = allPages.length === 1;
      const expectedLimit = isFirstPage ? 1 : 5;
      const nextOffset = allPages.reduce(
        (total, page) => total + page.length,
        0,
      );

      if (lastPage.length < expectedLimit) {
        return undefined;
      }

      return nextOffset;
    },
    staleTime: 5 * 60 * 1000,
  });

  const discussions = discussionsData?.pages.flatMap((p) => p) || [];

  const uniqueDiscussions = Array.from(
    new Map(discussions.map((item) => [item.id, item])).values(),
  );

  // Use refs to track latest values for the intersection observer callback
  const hasNextPageRef = useRef(hasNextPage);
  const isFetchingNextPageRef = useRef(isFetchingNextPage);

  useEffect(() => {
    hasNextPageRef.current = hasNextPage;
  }, [hasNextPage]);

  useEffect(() => {
    isFetchingNextPageRef.current = isFetchingNextPage;
  }, [isFetchingNextPage]);

  const lastPostElementRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Don't set up observer if loading, fetching, or no more pages
    if (loadingDiscussions || isFetchingNextPage || !hasNextPage) {
      return;
    }

    const currentElement = lastPostElementRef.current;
    if (!currentElement) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const isIntersecting = entries[0].isIntersecting;
        const hasNext = hasNextPageRef.current;
        const isFetching = isFetchingNextPageRef.current;

        // Use refs to get the latest values
        if (isIntersecting && hasNext && !isFetching) {
          fetchNextPage();
        }
      },
      { threshold: 0.1 },
    );

    observer.observe(currentElement);

    return () => {
      observer.disconnect();
    };
  }, [loadingDiscussions, isFetchingNextPage, hasNextPage, fetchNextPage]);

  const { data: membershipData } = useQuery({
    queryKey: ["membership", community?.id],
    queryFn: () => api.communities.checkMembership(community!.id),
    enabled: !!community?.id && isLoggedIn,
  });

  const { data: members, refetch: refetchMembers } = useQuery<Member[]>({
    queryKey: ["community-members", community?.id],
    queryFn: () =>
      api.communities.getMembers(community!.id) as Promise<Member[]>,
    enabled: !!community?.id && showMembers,
  });

  const { data: myCommunities } = useQuery<MyCommunity[]>({
    queryKey: ["my-communities"],
    queryFn: () => api.communities.getMy(),
    enabled: isLoggedIn,
  });

  const userRole =
    (myCommunities as MyCommunity[])?.find(
      (c: MyCommunity) => c.id === community?.id,
    )?.user_role || null;

  const isMember = membershipData?.is_member || false;

  const updateRoleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: number; role: string }) =>
      api.communities.updateMemberRole(community!.id, userId, role),
    onSuccess: () => {
      refetchMembers();
      queryClient.invalidateQueries({ queryKey: ["my-communities"] });
    },
    onError: (error: Error) => {
      console.error("Failed to update role:", error);
      alert(error.message || "Failed to update role");
    },
  });

  const joinMutation = useMutation({
    mutationFn: () => api.communities.join(community!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["community", communityName] });
      queryClient.invalidateQueries({
        queryKey: ["membership", community?.id],
      });
    },
    onError: (error: Error) => {
      console.error("Failed to join:", error);
      if (error.message?.includes("401")) {
        router.push("/auth");
      }
    },
  });

  const leaveMutation = useMutation({
    mutationFn: () => api.communities.leave(community!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["community", communityName] });
      queryClient.invalidateQueries({
        queryKey: ["membership", community?.id],
      });
    },
    onError: (error: Error) => {
      console.error("Failed to leave:", error);
    },
  });

  const handleShare = async () => {
    const pathMatch = window.location.pathname.match(/^(\/[^/]+)/);
    const basePath = pathMatch ? pathMatch[1] : "";
    const shareUrl = `${window.location.origin}${basePath}/community/h/${communityName}`;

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
      } catch {
        document.body.removeChild(textArea);
        return false;
      }
    };

    if (navigator.share) {
      try {
        await navigator.share({
          title: community?.display_name || communityName,
          text: community?.description || `Check out h/${communityName}`,
          url: shareUrl,
        });
        return;
      } catch (err: unknown) {
        const error = err as Error;
        if (error?.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Link copied to clipboard");
      return;
    } catch {
      // Fall through to legacy method
    }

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
      <div className="flex justify-center py-20 bg-[#010409] min-h-full">
        <Loader2 className="w-6 h-6 animate-spin text-[#7d8590]" />
      </div>
    );
  }

  if (!community) {
    return (
      <div className="text-[#e6edf3] p-10 bg-[#010409] min-h-full">
        <div className="max-w-3xl mx-auto text-center py-20">
          <h1 className="text-xl font-semibold mb-2">Community not found</h1>
          <p className="text-[#7d8590]">
            The community you&apos;re looking for doesn&apos;t exist.
          </p>
        </div>
      </div>
    );
  }

  const isSpecialCommunity = SPECIAL_COMMUNITIES.includes(community.name);

  if (isSpecialCommunity) {
    return <AdaHPCGuide />;
  }

  const filteredDiscussions = uniqueDiscussions?.filter(
    (post) => !selectedTag || post.discussion_type === selectedTag,
  );

  return (
    <div className="min-h-full bg-[#010409] pb-20 md:pb-0">
      {/* GitHub-style Header */}
      <div className="sticky top-0 z-20 bg-[#010409]/95 backdrop-blur-sm border-b border-[#21262d]">
        <div className="px-4 py-3 flex items-center gap-3 max-w-3xl mx-auto">
          <button
            onClick={() => router.back()}
            className="text-[#7d8590] hover:text-[#e6edf3] hover:bg-[#21262d] p-2 rounded-md transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="font-semibold text-[#e6edf3] text-base truncate mb-1">
              {community.display_name}
            </h1>
            <button
              onClick={() => {}}
              className="font-medium text-white px-2 py-0.5 rounded-md text-xs transition-opacity hover:opacity-80"
              style={{ backgroundColor: community.color || "#30363d" }}
            >
              h/{community.name}
            </button>
          </div>
          <button
            onClick={handleShare}
            className="text-[#7d8590] hover:text-[#e6edf3] hover:bg-[#21262d] p-2 rounded-md transition-colors"
            title="Share community"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleJoinLeave}
            disabled={joinMutation.isPending || leaveMutation.isPending}
            className={cn(
              "font-medium px-3 py-1.5 rounded-md text-sm transition-all duration-150 flex items-center gap-1.5 border",
              isMember
                ? "bg-transparent text-[#f85149] border-[#f85149]/40 hover:bg-[#f85149]/10"
                : "bg-[#238636] text-white border-[#238636] hover:bg-[#2ea043]",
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
              <>
                <Bookmark className="w-3.5 h-3.5" />
                Join
              </>
            )}
          </button>
        </div>
      </div>

      {/* Community Info Box */}
      <div className="border-b border-[#21262d] bg-[#0d1117]">
        <div className="px-4 py-4 max-w-3xl mx-auto">
          <p className="text-sm text-[#7d8590] leading-relaxed mb-4">
            {community.description}
          </p>

          {/* User Role Badge */}
          {(userRole || isSuperAdmin) && (
            <div className="mb-3">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium border",
                  userRole === "admin" || isSuperAdmin
                    ? "bg-[#a371f7]/10 text-[#a371f7] border-[#a371f7]/30"
                    : userRole === "moderator"
                      ? "bg-[#3fb950]/10 text-[#3fb950] border-[#3fb950]/30"
                      : "bg-[#21262d] text-[#7d8590] border-[#30363d]",
                )}
              >
                <Shield className="w-3 h-3" />
                {(
                  userRole || (isSuperAdmin ? "SUPER ADMIN" : "")
                ).toUpperCase()}
              </span>
            </div>
          )}

          <div className="flex items-center gap-3 text-xs text-[#7d8590] flex-wrap">
            <div className="flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              <span>{community.member_count.toLocaleString()} members</span>
            </div>
            {community.research_field && (
              <>
                <span className="text-[#30363d]">·</span>
                <span className="px-2 py-0.5 bg-[#21262d] rounded-md text-[#e6edf3] border border-[#30363d]">
                  {community.research_field}
                </span>
              </>
            )}

            {(userRole === "admin" ||
              userRole === "moderator" ||
              isSuperAdmin) && (
              <>
                <span className="text-[#30363d]">·</span>
                <button
                  onClick={() => setShowMembers(!showMembers)}
                  className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#21262d] hover:bg-[#30363d] text-[#e6edf3] transition-colors border border-[#30363d]"
                >
                  <UserCog className="w-3.5 h-3.5" />
                  Manage
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Members Management Panel */}
      {showMembers &&
        (userRole === "admin" || userRole === "moderator" || isSuperAdmin) && (
          <div className="border-b border-[#21262d] bg-[#161b22]">
            <div className="px-4 py-4 max-w-3xl mx-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-[#e6edf3] flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#3fb950]" />
                  Member Management
                </h3>
                <button
                  onClick={() => setShowMembers(false)}
                  className="text-[#7d8590] hover:text-[#e6edf3] hover:bg-[#21262d] p-1 rounded-md transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {members?.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between border-b border-[#21262d] last:border-0 px-1 py-3 hover:bg-[#161b22] transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-medium text-sm text-[#e6edf3] truncate">
                        {member.username}
                      </span>
                      {member.full_name && (
                        <span className="text-xs text-[#7d8590] truncate">
                          {member.full_name}
                        </span>
                      )}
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
                        className="bg-[#0d1117] border border-[#30363d] rounded-md px-2 py-1 text-xs text-[#e6edf3] focus:outline-none focus:border-[#58a6ff] hover:bg-[#21262d] transition-colors cursor-pointer"
                      >
                        <option value="member">Member</option>
                        <option value="moderator">Moderator</option>
                        <option value="admin">Admin</option>
                      </select>
                    ) : (
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-full text-[10px] font-medium border uppercase tracking-wide",
                          member.role === "admin"
                            ? "bg-[#a371f7]/10 text-[#a371f7] border-[#a371f7]/30"
                            : member.role === "moderator"
                              ? "bg-[#3fb950]/10 text-[#3fb950] border-[#3fb950]/30"
                              : "bg-[#21262d] text-[#7d8590] border-[#30363d]",
                        )}
                      >
                        {member.role}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

      {/* Sort Controls + Create Post - GitHub style */}
      <div className="sticky top-19 z-10 bg-[#010409]/95 backdrop-blur-sm border-b border-[#21262d]">
        <div className="px-4 py-2.5 flex items-center gap-2 max-w-3xl mx-auto">
          <div className="flex rounded-md border border-[#30363d] overflow-hidden">
            {["new", "top"].map((sort) => (
              <button
                key={sort}
                onClick={() => setSortBy(sort)}
                className={cn(
                  "px-3 py-1.5 text-xs font-medium transition-colors capitalize",
                  sortBy === sort
                    ? "bg-[#21262d] text-[#f0f6fc]"
                    : "text-[#7d8590] hover:text-[#e6edf3] hover:bg-[#21262d]/50",
                )}
              >
                {sort}
              </button>
            ))}
          </div>

          <button
            onClick={handleCreatePost}
            className="ml-auto text-black px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-150 flex items-center gap-1.5 bg-white hover:bg-white/90 active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            New discussion
          </button>
        </div>
      </div>

      {/* Floating Filter Button */}
      <div
        ref={filterRef}
        className="fixed bottom-24 right-4 z-40 flex flex-col items-end gap-2"
      >
        {showFilters && (
          <div className="bg-[#161b22] border border-[#30363d] rounded-lg shadow-xl flex flex-col w-40 overflow-hidden animate-in slide-in-from-bottom-2 fade-in duration-200">
            <div className="px-3 py-2 border-b border-[#21262d]">
              <span className="text-xs font-semibold text-[#7d8590]">
                Filter by type
              </span>
            </div>
            <div className="p-1">
              <button
                onClick={() => {
                  setSelectedTag(null);
                  setShowFilters(false);
                }}
                className={cn(
                  "w-full px-3 py-2 rounded-md text-sm text-left transition-colors",
                  !selectedTag
                    ? "bg-[#21262d] text-[#f0f6fc]"
                    : "text-[#7d8590] hover:bg-[#21262d]/50 hover:text-[#e6edf3]",
                )}
              >
                All discussions
              </button>
              {DISCUSSION_TYPES.map(
                (type: { value: string; label: string }) => (
                  <button
                    key={type.value}
                    onClick={() => {
                      setSelectedTag(
                        type.value === selectedTag ? null : type.value,
                      );
                      setShowFilters(false);
                    }}
                    className={cn(
                      "w-full px-3 py-2 rounded-md text-sm text-left transition-colors",
                      selectedTag === type.value
                        ? "bg-[#21262d] text-[#f0f6fc]"
                        : "text-[#7d8590] hover:bg-[#21262d]/50 hover:text-[#e6edf3]",
                    )}
                  >
                    {type.label}
                  </button>
                ),
              )}
            </div>
          </div>
        )}
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={cn(
            "p-3 rounded-lg shadow-lg transition-all duration-150 active:scale-95 border",
            selectedTag || showFilters
              ? "bg-white text-black border-white hover:bg-white/90"
              : "bg-[#21262d] text-[#e6edf3] border-[#30363d] hover:bg-[#30363d] hover:border-[#484f58]",
          )}
        >
          {showFilters ? (
            <X className="w-5 h-5" />
          ) : (
            <Filter className="w-5 h-5" />
          )}
        </button>
      </div>

      {/* Posts */}
      <div className="px-4 py-4 max-w-3xl mx-auto">
        {loadingDiscussions ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-6 h-6 animate-spin text-[#7d8590]" />
          </div>
        ) : (
          <div className="space-y-2">
            {filteredDiscussions?.map((post) => (
              <div key={post.id}>
                <CommunityPostCard
                  id={post.id}
                  title={post.title}
                  content={post.content}
                  author={post.author_username || "Unknown"}
                  communityName={post.community_name || ""}
                  upvotes={post.upvotes}
                  downvotes={post.downvotes}
                  userVote={post.user_vote}
                  discussionType={post.discussion_type || ""}
                  commentsCount={post.reply_count || 0}
                  createdAt={post.created_at}
                  communityColor={community.color}
                  isPinned={post.is_pinned}
                />
              </div>
            ))}

            {!filteredDiscussions?.length && (
              <div className="text-center py-20">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#21262d] flex items-center justify-center">
                  <Plus className="w-8 h-8 text-[#484f58]" />
                </div>
                <p className="text-[#7d8590] text-sm">
                  No discussions found
                  {selectedTag
                    ? ` for ${DISCUSSION_TYPES.find((t: { value: string; label: string }) => t.value === selectedTag)?.label || ""}`
                    : ""}
                </p>
                <button
                  onClick={handleCreatePost}
                  className="mt-4 text-black px-4 py-2 rounded-md text-sm font-medium transition-all bg-white hover:bg-white/90 active:scale-95"
                >
                  Create the first discussion
                </button>
              </div>
            )}

            {/* Sentinel element for infinite scroll - only render when there are more pages */}
            {!loadingDiscussions &&
              hasNextPage &&
              filteredDiscussions &&
              filteredDiscussions.length > 0 && (
                <div ref={lastPostElementRef} className="h-px" />
              )}

            {/* Loading Spinner for next page */}
            {isFetchingNextPage && (
              <div className="py-4 flex justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-[#7d8590]" />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
