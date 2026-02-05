"use client";

import { useQuery } from "@tanstack/react-query";
import { Loader2, SlidersHorizontal, X } from "lucide-react";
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
    <div className="min-h-full bg-[#010409] pb-20">
      {/* GitHub-style sub-header */}
      <div className="sticky top-0 z-10 bg-[#010409]/95 backdrop-blur-sm border-b border-[#21262d] px-4 py-3">
        <CommunityList showJoined={showJoined} setShowJoined={setShowJoined} />
      </div>

      {/* Floating Filter Button */}
      <div
        ref={filterRef}
        className="fixed bottom-24 right-4 z-40 flex flex-col items-end gap-2"
      >
        {showFilters && (
          <div className="bg-[#161b22] border border-[#30363d] rounded-lg shadow-xl flex flex-col w-40 overflow-hidden animate-in slide-in-from-bottom-2 fade-in duration-200">
            <div className="px-3 py-2 border-b border-[#21262d]">
              <span className="text-xs font-semibold text-[#7d8590]">Filter by type</span>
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
                    "w-full px-3 py-2 rounded-md text-sm text-left transition-colors",
                    selectedTag === type.value
                      ? "bg-[#21262d] text-[#f0f6fc]"
                      : "text-[#7d8590] hover:bg-[#21262d]/50 hover:text-[#e6edf3]",
                  )}
                >
                  {type.label}
                </button>
              ))}
            </div>
          </div>
        )}
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={cn(
            "p-3 rounded-lg shadow-lg transition-all duration-150 active:scale-95 border",
            selectedTag || showFilters
              ? "bg-[#238636] text-white border-[#238636] hover:bg-[#2ea043]"
              : "bg-[#21262d] text-[#e6edf3] border-[#30363d] hover:bg-[#30363d] hover:border-[#484f58]",
          )}
        >
          {showFilters ? (
            <X className="w-5 h-5" />
          ) : (
            <SlidersHorizontal className="w-5 h-5" />
          )}
        </button>
      </div>

      {/* Feed - GitHub-style list */}
      <div className="px-4 py-4 max-w-3xl mx-auto">
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-6 h-6 animate-spin text-[#7d8590]" />
          </div>
        ) : (
          <div className="space-y-2">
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
                isPinned={post.is_pinned}
              />
            ))}

            {!filteredDiscussions?.length && (
              <div className="text-center py-20">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#21262d] flex items-center justify-center">
                  <SlidersHorizontal className="w-8 h-8 text-[#484f58]" />
                </div>
                <p className="text-[#7d8590] text-sm">
                  No discussions found
                  {selectedTag
                    ? ` for ${DISCUSSION_TYPES.find((t) => t.value === selectedTag)?.label}`
                    : ""}
                </p>
                <p className="text-xs mt-1 text-[#484f58]">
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
