"use client";

import { useQuery } from "@tanstack/react-query";
import { Loader2, Plus, Filter, X } from "lucide-react";
import { api } from "@/lib/api";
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
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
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

  const filteredDiscussions = discussions?.filter((post: any) =>
    !selectedTag || post.discussion_type === selectedTag
  );

  return (
    <div className="min-h-full bg-black pb-24">
      {/* Sub-Header (Reddit style) */}
      <div className="sticky top-0 z-10 bg-ig-elevated/80 backdrop-blur border-b border-ig-stroke px-4 py-2">
         <CommunityList showJoined={showJoined} setShowJoined={setShowJoined} />
      </div>

      {/* Floating Filter Button */}
      <div ref={filterRef} className="fixed bottom-24 right-4 z-40 flex flex-col items-end gap-2">
         {showFilters && (
            <div className="bg-neutral-900/95 backdrop-blur border border-neutral-800 p-2 rounded-xl shadow-2xl flex flex-col gap-1.5 min-w-[140px] animate-in slide-in-from-bottom-2 fade-in duration-200">
               <button
                  onClick={() => {
                      setSelectedTag(null);
                      setShowFilters(false);
                  }}
                  className={cn(
                    "px-3 py-2 rounded-lg text-sm font-medium transition-colors text-left w-full hover:bg-neutral-800",
                     !selectedTag 
                       ? "bg-white/10 text-white" 
                       : "text-neutral-400"
                  )}
              >
                  All Posts
              </button>
              {DISCUSSION_TYPES.map(type => (
                  <button
                    key={type.value}
                    onClick={() => {
                        setSelectedTag(type.value === selectedTag ? null : type.value);
                        setShowFilters(false);
                    }}
                    className={cn(
                        "px-3 py-2 rounded-lg text-sm font-medium transition-colors text-left w-full hover:bg-neutral-800",
                        selectedTag === type.value
                            ? "bg-white/10 text-white"
                            : "text-neutral-400"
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
                : "bg-neutral-900 text-white border-neutral-800 hover:bg-neutral-800"
           )}
         >
           {showFilters ? <X className="w-6 h-6" /> : <Filter className="w-6 h-6" />}
         </button>
      </div>

      {/* Feed */}
      <div className="p-2 sm:p-4 max-w-2xl mx-auto">
        {isLoading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="w-8 h-8 animate-spin text-ig-secondary" />
          </div>
        ) : (
          <div className="space-y-2">
            {filteredDiscussions?.map((post: any) => (
              <CommunityPostCard
                id={post.id}
                key={post.id}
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
                communityColor={post.community_color}
              />
            ))}
             
             {!filteredDiscussions?.length && (
                 <div className="text-center py-20 text-ig-secondary">
                     <p>No discussions found{selectedTag ? ` for ${DISCUSSION_TYPES.find(t => t.value === selectedTag)?.label}` : ""}.</p>
                 </div>
             )}
          </div>
        )}
      </div>
    </div>
  );
}
