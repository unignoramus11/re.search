"use client";

import { MessageSquare, ArrowUp, ArrowDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

interface SearchDiscussionCardProps {
  id: number;
  title: string;
  content: string;
  upvotes: number;
  downvotes: number;
  views: number;
  discussionType?: string;
  createdAt?: string;
  communityId?: number;
  authorId?: number;
}

const typeColors: Record<string, string> = {
  question: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  collab: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  news: "bg-green-500/20 text-green-400 border-green-500/30",
  general: "bg-neutral-700/50 text-neutral-400 border-neutral-600/30",
};

function getTimeAgo(dateString?: string): string {
  if (!dateString) return "";
  const now = new Date();
  const date = new Date(dateString);
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString();
}

export function SearchDiscussionCard({
  id,
  title,
  content,
  upvotes,
  downvotes,
  views,
  discussionType = "general",
  createdAt,
}: SearchDiscussionCardProps) {
  const router = useRouter();
  const score = upvotes - downvotes;

  return (
    <div
      onClick={() => router.push(`/community/post/${id}`)}
      className="group flex gap-3 p-3 bg-neutral-900/50 hover:bg-neutral-800/70 border border-neutral-800 hover:border-neutral-700 rounded-xl cursor-pointer transition-all duration-200"
    >
      {/* Vote score */}
      <div className="flex flex-col items-center gap-1 text-neutral-400 shrink-0">
        <ArrowUp className="w-4 h-4" />
        <span
          className={cn(
            "text-sm font-semibold",
            score > 0 && "text-orange-400",
            score < 0 && "text-blue-400",
          )}
        >
          {score}
        </span>
        <ArrowDown className="w-4 h-4" />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={cn(
              "text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full border",
              typeColors[discussionType] || typeColors.general,
            )}
          >
            {discussionType}
          </span>
          {createdAt && (
            <span className="text-[10px] text-neutral-500">
              {getTimeAgo(createdAt)}
            </span>
          )}
        </div>

        <h3 className="text-sm font-semibold text-white line-clamp-2 mt-1.5 group-hover:text-white/90">
          {title}
        </h3>

        <p className="text-xs text-neutral-400 line-clamp-2 mt-1">{content}</p>

        {/* Meta */}
        <div className="flex items-center gap-4 mt-2 text-[10px] text-neutral-500">
          <span className="flex items-center gap-1">
            <MessageSquare className="w-3 h-3" />
            View discussion
          </span>
          <span>{views} views</span>
        </div>
      </div>
    </div>
  );
}
