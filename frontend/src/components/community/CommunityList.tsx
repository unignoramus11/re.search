"use client";

import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useState, useRef, useEffect } from "react";
import { Loader2 } from "lucide-react";

interface CommunityListProps {
  showJoined: boolean;
  setShowJoined: (show: boolean) => void;
}

export function CommunityList({ showJoined, setShowJoined }: CommunityListProps) {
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

  // Intersection Observer for infinite scrolling
  const observerTarget = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.1, rootMargin: "0px 100px 0px 0px" } // Load earlier for horizontal scroll
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (isLoading)
    return <div className="h-10 w-full animate-pulse bg-white/5 rounded-lg" />;

  const displayCommunities = communitiesData?.pages.flat() || [];
  const joinedIds = new Set(myCommunities?.map((c: any) => c.id) || []);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide py-2 px-1">
        <button
          onClick={() => setShowJoined(false)}
          className={cn(
            "px-4 py-2 rounded-full text-sm font-semibold transition-colors whitespace-nowrap",
            !showJoined
              ? "bg-white text-black"
              : "bg-ig-elevated border border-ig-stroke text-white hover:bg-white/10",
          )}
        >
          All
        </button>

        <button
          onClick={() => setShowJoined(true)}
          className={cn(
            "px-4 py-2 rounded-full text-sm font-semibold transition-colors whitespace-nowrap",
            showJoined
              ? "bg-orange-500 text-white"
              : "bg-ig-elevated border border-ig-stroke text-white hover:bg-white/10",
          )}
        >
          Joined ({Array.isArray(myCommunities) ? myCommunities.length : 0})
        </button>

        <div className="w-px h-6 border border-ig-stroke mx-1" />

        {displayCommunities?.map((community: any) => (
          <Link
            key={community.id}
            href={`/community/h/${community.name}`}
            style={{
              backgroundColor: community.color || undefined,
              borderColor: community.color || undefined,
            }}
            className={cn(
              "px-4 py-2 rounded-full text-sm font-medium transition-colors whitespace-nowrap flex items-center gap-1.5",
              // If color is present, use white text, otherwise fallback to default logic
              community.color
                ? "text-white hover:opacity-90"
                : joinedIds.has(community.id) && !showJoined
                  ? "bg-orange-500/20 border border-orange-500/50 text-orange-300 hover:bg-orange-500/30"
                  : "bg-ig-elevated border border-ig-stroke text-white hover:bg-white/10",
            )}
          >
            {community.display_name || community.name}
            {community.user_role === "moderator" && (
              <span className="text-[10px] bg-green-500/30 text-green-300 px-1.5 py-0.5 rounded-full">
                MOD
              </span>
            )}
            {community.user_role === "admin" && (
              <span className="text-[10px] bg-blue-500/30 text-blue-300 px-1.5 py-0.5 rounded-full">
                ADMIN
              </span>
            )}
          </Link>
        ))}
        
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
