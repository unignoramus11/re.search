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

// Sanitize content: strip HTML, trim, and clean up formatting
function sanitizeContent(content: string): string {
  // Strip HTML tags
  let cleaned = content.replace(/<[^>]*>/g, ' ');
  // Replace multiple spaces/newlines with single space
  cleaned = cleaned.replace(/\s+/g, ' ');
  // Trim leading/trailing whitespace and punctuation
  cleaned = cleaned.trim().replace(/^[^\w]+/, '');
  // Limit length and add ellipsis if needed
  if (cleaned.length > 180) {
    cleaned = cleaned.substring(0, 180).trim();
    // Don't cut in the middle of a word
    const lastSpace = cleaned.lastIndexOf(' ');
    if (lastSpace > 140) {
      cleaned = cleaned.substring(0, lastSpace);
    }
    cleaned += '…';
  }
  return cleaned;
}

// Generate a consistent color from a string
function getCommunityColor(name: string): string {
  const colors = [
    "#f97316", // orange
    "#3b82f6", // blue
    "#10b981", // emerald
    "#8b5cf6", // purple
    "#ec4899", // pink
    "#06b6d4", // cyan
    "#f59e0b", // amber
    "#14b8a6", // teal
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
  // Get base path from current URL (e.g., /re.search from /re.search/community)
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
  const score = upvotes - downvotes;
  const sanitizedContent = sanitizeContent(content);

  return (
    <div
      onClick={() => router.push(`/community/post/${id}`)}
      className="group relative rounded-xl overflow-hidden transition-all duration-150 cursor-pointer active:scale-[0.98] border-2"
      style={{
        background: `linear-gradient(135deg, ${explicitColor || '#3b82f6'}28 0%, transparent 100%), #000000`,
        borderColor: `${explicitColor || '#3b82f6'}50`
      }}
    >
      <div className="p-4">
        {/* Header - Community & Meta */}
        <div className="flex items-center gap-2 mb-3 text-xs">
          {/* Community Indicator Dot */}
          <span
            className="w-2 h-2 rounded-full flex-shrink-0"
            style={{ backgroundColor: communityColor }}
          />
          <button
            onClick={(e) => {
              e.stopPropagation();
              router.push(`/community/h/${communityName}`);
            }}
            className="font-semibold text-[#e6edf3] hover:text-white active:opacity-70"
          >
            h/{communityName}
          </button>
          <span className="text-[#484f58]">·</span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              router.push(`/profile/${author}`);
            }}
            className="text-[#8b949e] hover:text-[#c9d1d9] active:text-[#e6edf3] transition-colors"
          >
            u/{author}
          </button>

          {/* Discussion Type Badge */}
          <span
            className={cn(
              "ml-auto px-2 py-0.5 rounded-md text-[10px] font-medium uppercase tracking-wide",
              discussionType === "question"
                ? "bg-orange-500/10 text-orange-400 border border-orange-500/20"
                : discussionType === "collab"
                  ? "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                  : discussionType === "news"
                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                    : "bg-[#21262d] text-[#8b949e] border border-[#30363d]",
            )}
          >
            {discussionType}
          </span>
        </div>

        {/* Title */}
        <h3 className="font-semibold text-base text-[#e6edf3] leading-snug mb-2">
          {title}
        </h3>

        {/* Content Preview */}
        <p className="text-sm text-[#8b949e] leading-relaxed mb-4 break-words">
          {sanitizedContent}
        </p>

        {/* Action Bar */}
        <div className="flex items-center gap-1 pt-2 border-t border-[#21262d]">
          <VoteControl
            initialUpvotes={upvotes}
            initialDownvotes={downvotes}
            targetId={id}
            initialUserVote={userVote}
            orientation="horizontal"
            communityColor={communityColor}
          />
          
          <button
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1.5 text-[#8b949e] hover:text-[#c9d1d9] active:text-[#e6edf3] active:bg-[#21262d] px-3 py-1.5 rounded-lg transition-all duration-150 text-xs font-medium"
          >
            <MessageSquare className="w-4 h-4" />
            <span>{commentsCount}</span>
          </button>

          <button
            onClick={(e) => handleShare(e, id)}
            className="flex items-center gap-1.5 text-[#8b949e] hover:text-[#c9d1d9] active:text-[#e6edf3] active:bg-[#21262d] px-3 py-1.5 rounded-lg transition-all duration-150 text-xs font-medium"
          >
            <Share2 className="w-4 h-4" />
          </button>

          <span className="ml-auto text-[#6e7681] text-xs">{getTimeAgo(createdAt)}</span>
        </div>
      </div>
    </div>
  );
}
