"use client";

import { useQuery } from "@tanstack/react-query";
import { Loader2, Plus } from "lucide-react";
import { api } from "@/lib/api";
import { CommunityPostCard } from "@/components/community/CommunityPostCard";
import { CommunityList } from "@/components/community/CommunityList";

export default function CommunityPage() {
  const { data: discussions, isLoading } = useQuery({
    queryKey: ["discussions"],
    queryFn: () => api.discussions.getAll(),
  });

  return (
    <div className="min-h-full bg-black pb-24">
      {/* Sub-Header (Reddit style) */}
      <div className="sticky top-0 z-10 bg-ig-elevated/80 backdrop-blur border-b border-ig-stroke px-4 py-2">
         <CommunityList />
      </div>

      {/* Feed */}
      <div className="p-2 sm:p-4 max-w-2xl mx-auto">
        {isLoading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="w-8 h-8 animate-spin text-ig-secondary" />
          </div>
        ) : (
          <div className="space-y-2">
            {discussions?.map((post: any) => (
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
              />
            ))}
             
             {!discussions?.length && (
                 <div className="text-center py-20 text-ig-secondary">
                     <p>No discussions found.</p>
                 </div>
             )}
          </div>
        )}
      </div>
    </div>
  );
}
