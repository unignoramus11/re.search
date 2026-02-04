"use client";

import { toast } from "sonner";
import { MessageSquare, Share2 } from "lucide-react";
import { VoteControl } from "./VoteControl";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

interface CommunityPostCardProps {
  id: number;
  title: string;
  content: string;
  author: string;
  communityName: string;
  upvotes: number;
  downvotes: number;
  userVote?: "up" | "down" | null;
  commentsCount: number;
  createdAt: string;
  discussionType: string;
  communityColor?: string | null;
}

function getTimeAgo(dateString: string): string {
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

// Generate a consistent color from a string
function getCommunityColor(name: string): string {
  const colors = [
    "from-orange-500 to-red-500",
    "from-blue-500 to-indigo-500",
    "from-green-500 to-emerald-500",
    "from-purple-500 to-pink-500",
    "from-yellow-500 to-orange-500",
    "from-cyan-500 to-blue-500",
    "from-rose-500 to-pink-500",
    "from-teal-500 to-green-500",
    "from-violet-500 to-purple-500",
    "from-amber-500 to-yellow-500",
  ];

  // Simple hash function
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash = hash & hash;
  }

  return colors[Math.abs(hash) % colors.length];
}

async function handleShare(e: React.MouseEvent, id: number) {
  e.stopPropagation();
  // Get base path from current URL (e.g., /Re.Search from /Re.Search/community)
  const pathMatch = window.location.pathname.match(/^(\/[^/]+)/);
  const basePath = pathMatch ? pathMatch[1] : "";
  const shareUrl = `${window.location.origin}${basePath}/community/post/${id}`;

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
      await navigator.share({ url: shareUrl });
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
}

export function CommunityPostCard({
  id,
  title,
  content,
  author,
  communityName,
  upvotes,
  downvotes,
  userVote,
  commentsCount,
  createdAt,
  discussionType,
  communityColor: explicitColor,
}: CommunityPostCardProps) {
  const router = useRouter();
  const communityColor = explicitColor || getCommunityColor(communityName);

  return (
    <div
      onClick={() => router.push(`/community/post/${id}`)}
      className="group bg-neutral-900/50 hover:bg-neutral-800/70 border border-neutral-800 hover:border-neutral-700 rounded-2xl overflow-hidden transition-all duration-200 cursor-pointer active:scale-[0.99] active:bg-neutral-800"
    >
      <div className="flex">
        {/* Vote Sidebar - Community Color */}
        <div
          className={cn(
            "w-10 flex-shrink-0 flex flex-col items-center py-3 bg-opacity-20",
            !explicitColor && "bg-gradient-to-b",
            !explicitColor && communityColor,
          )}
          style={
            explicitColor
              ? { backgroundColor: explicitColor, opacity: 0.9 }
              : undefined
          }
        >
          <VoteControl
            initialUpvotes={upvotes}
            initialDownvotes={downvotes}
            targetId={id}
            initialUserVote={userVote}
            orientation="vertical"
          />
        </div>

        {/* Content Area */}
        <div className="flex-1 p-3 pl-2">
          {/* Header - Community & Meta */}
          <div className="flex items-center gap-1.5 mb-2 text-xs flex-wrap">
            <button
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/community/h/${communityName}`);
              }}
              className="font-bold text-white hover:underline"
            >
              h/{communityName}
            </button>
            <span className="text-neutral-500">•</span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/profile/${author}`);
              }}
              className="text-neutral-400 hover:text-white hover:underline transition-colors"
            >
              u/{author}
            </button>
            <span className="text-neutral-500">•</span>
            <span className="text-neutral-500">{getTimeAgo(createdAt)}</span>

            {/* Discussion Type Badge */}
            <span
              className={cn(
                "ml-auto px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide",
                discussionType === "question"
                  ? "bg-orange-500/20 text-orange-400 border border-orange-500/30"
                  : discussionType === "collab"
                    ? "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                    : discussionType === "news"
                      ? "bg-green-500/20 text-green-400 border border-green-500/30"
                      : "bg-neutral-700/50 text-neutral-400 border border-neutral-600/30",
              )}
            >
              {discussionType}
            </span>
          </div>

          {/* Title */}
          <h3 className="font-semibold text-[15px] text-white leading-snug mb-1.5 group-hover:text-white/90">
            {title}
          </h3>

          {/* Content Preview */}
          <p className="text-sm text-neutral-400 line-clamp-2 leading-relaxed mb-3">
            {content}
          </p>

          {/* Action Bar */}
          <div className="flex items-center gap-1 -ml-1.5">
            <button
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1.5 text-neutral-400 hover:bg-neutral-700/50 px-2.5 py-1.5 rounded-full transition-colors text-xs font-medium"
            >
              <MessageSquare className="w-4 h-4" />
              <span>
                {commentsCount} {commentsCount === 1 ? "Comment" : "Comments"}
              </span>
            </button>

            <button
              onClick={(e) => handleShare(e, id)}
              className="flex items-center gap-1.5 text-neutral-400 hover:bg-neutral-700/50 px-2.5 py-1.5 rounded-full transition-colors text-xs font-medium"
            >
              <Share2 className="w-4 h-4" />
              <span>Share</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
