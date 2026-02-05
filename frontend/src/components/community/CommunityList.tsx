"use client";

import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { api, Community, MyCommunity } from "@/lib/api";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useRef, useEffect } from "react";
import { Pin } from "lucide-react";
import { Loader2 } from "lucide-react";

interface CommunityListProps {
  showJoined: boolean;
  setShowJoined: (show: boolean) => void;
}

export function CommunityList({
  showJoined,
  setShowJoined,
}: CommunityListProps) {
  const {
    data: communitiesData,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["communities", showJoined], // Add dependency on showJoined
    queryFn: ({ pageParam = 0 }) => {
      const limit = 20;
      return api.communities.getAll(showJoined, "", limit, pageParam as number);
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const limit = 20;
      if (lastPage.length < limit) return undefined;
      return allPages.length * limit;
    },
  });

  const { data: myCommunities } = useQuery({
    queryKey: ["my-communities"],
    queryFn: () => api.communities.getMy(),
  });

  const { data: pinnedCommunities } = useQuery({
    queryKey: ["pinned-communities"],
    queryFn: () => api.communities.getPinned(),
  });

  // Intersection Observer for infinite scrolling
  const observerTarget = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.1, rootMargin: "0px 100px 0px 0px" }, // Load earlier for horizontal scroll
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (isLoading)
    return (
      <div className="h-10 w-full animate-pulse bg-[#21262d] rounded-lg" />
    );

  const displayCommunities = communitiesData?.pages.flat() || [];
  const joinedIds = new Set(myCommunities?.map((c: MyCommunity) => c.id) || []);
  const pinnedIds = new Set(
    pinnedCommunities?.map((c: Community) => c.id) || [],
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide py-1 px-0.5">
        <button
          onClick={() => setShowJoined(false)}
          className={cn(
            "px-4 py-2 rounded-lg text-sm font-medium transition-all duration-150 whitespace-nowrap",
            !showJoined
              ? "bg-[#e6edf3] text-[#0d1117]"
              : "bg-[#21262d] border border-[#30363d] text-[#8b949e] hover:text-[#c9d1d9] active:text-[#e6edf3] active:border-[#484f58]",
          )}
        >
          All
        </button>

        <button
          onClick={() => setShowJoined(true)}
          className={cn(
            "px-4 py-2 rounded-lg text-sm font-medium transition-all duration-150 whitespace-nowrap",
            showJoined
              ? "bg-emerald-500/90 text-white"
              : "bg-[#21262d] border border-[#30363d] text-[#8b949e] hover:text-[#c9d1d9] active:text-[#e6edf3] active:border-[#484f58]",
          )}
        >
          Joined ({Array.isArray(myCommunities) ? myCommunities.length : 0})
        </button>

        <div className="w-px h-5 bg-[#30363d] mx-1" />

        {(displayCommunities as (Community & { user_role?: string })[]).map(
          (community) => (
            <Link
              key={community.id}
              href={`/community/h/${community.name}`}
              className={cn(
                "px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 whitespace-nowrap flex items-center gap-1.5",
                "bg-[#21262d] border text-[#e6edf3] hover:bg-[#262c36] active:bg-[#30363d]",
                joinedIds.has(community.id) && !showJoined
                  ? "border-[#484f58]"
                  : "border-[#30363d] active:border-[#484f58]",
              )}
              style={
                community.color
                  ? {
                      borderColor: community.color + "40",
                      backgroundColor: community.color + "15",
                    }
                  : undefined
              }
            >
              {/* Community color indicator */}
              {community.color && (
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: community.color }}
                />
              )}
              {pinnedIds.has(community.id) && (
                <Pin className="w-3 h-3 text-[#8b949e]" fill="currentColor" />
              )}
              <span>{community.display_name || community.name}</span>
              {community.user_role === "moderator" && (
                <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded">
                  MOD
                </span>
              )}
              {community.user_role === "admin" && (
                <span className="text-[10px] bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded">
                  ADMIN
                </span>
              )}
            </Link>
          ),
        )}

        {/* Sentinel for infinite scroll */}
        <div ref={observerTarget} className="flex items-center px-4">
          {isFetchingNextPage && (
            <Loader2 className="w-4 h-4 animate-spin text-ig-secondary" />
          )}
        </div>
      </div>
    </div>
  );
}
