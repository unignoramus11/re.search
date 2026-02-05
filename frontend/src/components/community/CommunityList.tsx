"use client";

import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { api, Community } from "@/lib/api";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useRef, useEffect } from "react";
import { Pin, Loader2, Users, Globe } from "lucide-react";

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
    queryKey: ["communities", showJoined],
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

  const observerTarget = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.1, rootMargin: "0px 100px 0px 0px" },
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (isLoading)
    return (
      <div className="h-10 w-full animate-pulse bg-[#21262d]/50 rounded-lg" />
    );

  const displayCommunities = communitiesData?.pages.flat() || [];
  const pinnedIds = new Set(
    pinnedCommunities?.map((c: Community) => c.id) || [],
  );

  return (
    <div className="overflow-x-auto scrollbar-hide">
      <div className="flex items-center gap-2 py-1">
        {/* Toggle buttons */}
        <div className="flex items-center bg-[#0d1117] rounded-lg p-1 border border-[#21262d] shrink-0">
          <button
            onClick={() => setShowJoined(false)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-150",
              !showJoined
                ? "bg-[#21262d] text-[#e6edf3] shadow-sm"
                : "text-[#7d8590] hover:text-[#e6edf3]",
            )}
          >
            <Globe className="w-3.5 h-3.5" />
            Explore
          </button>

          <button
            onClick={() => setShowJoined(true)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-150",
              showJoined
                ? "bg-[#21262d] text-[#e6edf3] shadow-sm"
                : "text-[#7d8590] hover:text-[#e6edf3]",
            )}
          >
            <Users className="w-3.5 h-3.5" />
            Joined
            {Array.isArray(myCommunities) && myCommunities.length > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-[#30363d] text-[#7d8590] tabular-nums">
                {myCommunities.length}
              </span>
            )}
          </button>
        </div>

        {/* Community pills with solid colors */}
        {(displayCommunities as (Community & { user_role?: string })[]).map(
          (community) => (
            <Link
              key={community.id}
              href={`/community/h/${community.name}`}
              className={cn(
                "px-3 py-2.75 rounded-lg text-xs font-medium transition-all duration-150 whitespace-nowrap flex items-center gap-1.5 shrink-0",
                "text-white hover:opacity-90 active:scale-[0.98]",
              )}
              style={{
                backgroundColor: community.color || "#30363d",
              }}
            >
              {pinnedIds.has(community.id) && (
                <Pin className="w-3 h-3 text-white/80" fill="currentColor" />
              )}
              <span>{community.display_name || community.name}</span>
              {community.user_role === "moderator" && (
                <span className="text-[9px] bg-white/20 text-white px-1 py-0.5 rounded uppercase tracking-wide">
                  mod
                </span>
              )}
              {community.user_role === "admin" && (
                <span className="text-[9px] bg-white/20 text-white px-1 py-0.5 rounded uppercase tracking-wide">
                  admin
                </span>
              )}
            </Link>
          ),
        )}

        {/* Sentinel for infinite scroll */}
        <div ref={observerTarget} className="flex items-center px-1 shrink-0">
          {isFetchingNextPage && (
            <Loader2 className="w-4 h-4 animate-spin text-[#7d8590]" />
          )}
        </div>

        {displayCommunities.length === 0 && (
          <span className="text-xs text-[#484f58] px-2 shrink-0">
            {showJoined ? "No communities joined yet" : "No communities found"}
          </span>
        )}
      </div>
    </div>
  );
}
