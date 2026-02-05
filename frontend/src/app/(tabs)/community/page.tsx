"use client";

import { useQuery } from "@tanstack/react-query";
import { Loader2, Filter, X } from "lucide-react";
import { api, Discussion } from "@/lib/api";
import { CommunityPostCard } from "@/components/community/CommunityPostCard";
import { CommunityList } from "@/components/community/CommunityList";
import { DISCUSSION_TYPES } from "@/lib/constants";
import { cn } from "@/lib/utils";

import { useState, useRef, useEffect } from "react";

export default function CommunityPage() {
  const [showJoined, setShowJoined] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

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

  const { data: discussions, isLoading } = useQuery({
    queryKey: ["discussions", showJoined],
    queryFn: () => api.discussions.getAll(undefined, "new", showJoined),
  });

  const filteredDiscussions = discussions?.filter(
    (post: Discussion) => !selectedTag || post.discussion_type === selectedTag,
  );

  return (
    <div className="min-h-full bg-black pb-24">
      {/* Sub-Header */}
      <div className="sticky top-0 z-10 bg-black/80 backdrop-blur-xl border-b border-[#21262d] px-4 py-2">
        <CommunityList showJoined={showJoined} setShowJoined={setShowJoined} />
      </div>

      {/* Floating Filter Button */}
      <div
        ref={filterRef}
        className="fixed bottom-24 right-4 z-40 flex flex-col items-end gap-2"
      >
        {showFilters && (
          <div className="bg-[#161b22]/95 backdrop-blur-xl border border-[#30363d] p-2 rounded-xl shadow-2xl flex flex-col gap-1 min-w-40 animate-in slide-in-from-bottom-2 fade-in duration-200">
            <button
              onClick={() => {
                setSelectedTag(null);
                setShowFilters(false);
              }}
              className={cn(
                "px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 text-left w-full",
                !selectedTag
                  ? "bg-[#21262d] text-[#e6edf3]"
                  : "text-[#8b949e] hover:text-[#c9d1d9] active:bg-[#21262d] active:text-[#e6edf3]",
              )}
            >
              All Posts
            </button>
            {DISCUSSION_TYPES.map((type) => (
              <button
                key={type.value}
                onClick={() => {
                  setSelectedTag(
                    type.value === selectedTag ? null : type.value,
                  );
                  setShowFilters(false);
                }}
                className={cn(
                  "px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 text-left w-full",
                  selectedTag === type.value
                    ? "bg-[#21262d] text-[#e6edf3]"
                    : "text-[#8b949e] hover:text-[#c9d1d9] active:bg-[#21262d] active:text-[#e6edf3]",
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
            "p-3.5 rounded-xl shadow-lg transition-all duration-150 active:scale-95 border",
            selectedTag || showFilters
              ? "bg-[#e6edf3] text-[#0d1117] border-[#e6edf3]"
              : "bg-[#21262d] text-[#e6edf3] border-[#30363d] hover:bg-[#262c36] active:bg-[#30363d]",
          )}
        >
          {showFilters ? (
            <X className="w-5 h-5" />
          ) : (
            <Filter className="w-5 h-5" />
          )}
        </button>
      </div>

      {/* Feed */}
      <div className="p-3 sm:p-4 max-w-2xl mx-auto">
        {isLoading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="w-8 h-8 animate-spin text-[#484f58]" />
          </div>
        ) : (
          <div className="space-y-3">
            {filteredDiscussions?.map((post: Discussion) => (
              <CommunityPostCard
                id={post.id}
                key={post.id}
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
                communityColor={post.community_color}
              />
            ))}

            {!filteredDiscussions?.length && (
              <div className="text-center py-20 text-[#8b949e]">
                <p className="text-base">
                  No discussions found
                  {selectedTag
                    ? ` for ${DISCUSSION_TYPES.find((t) => t.value === selectedTag)?.label}`
                    : ""}
                  .
                </p>
                <p className="text-sm mt-2 text-[#6e7681]">
                  Be the first to start a conversation!
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
