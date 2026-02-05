"use client";

import { toast } from "sonner";
import { MessageSquare, Share2, Pin } from "lucide-react";
import { VoteControl } from "./VoteControl";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { getTimeAgo } from "@/lib/time";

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
  isPinned?: boolean;
}

function sanitizeContent(content: string): string {
  let cleaned = content.replace(/<[^>]*>/g, " ");
  cleaned = cleaned.replace(/\s+/g, " ");
  cleaned = cleaned.trim().replace(/^[^\w]+/, "");
  if (cleaned.length > 180) {
    cleaned = cleaned.substring(0, 180).trim();
    const lastSpace = cleaned.lastIndexOf(" ");
    if (lastSpace > 140) {
      cleaned = cleaned.substring(0, lastSpace);
    }
    cleaned += "...";
  }
  return cleaned;
}

function getCommunityColor(name: string): string {
  const colors = [
    "#f97316",
    "#3b82f6",
    "#10b981",
    "#8b5cf6",
    "#ec4899",
    "#06b6d4",
    "#f59e0b",
    "#14b8a6",
  ];

  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash = hash & hash;
  }

  return colors[Math.abs(hash) % colors.length];
}

async function handleShare(e: React.MouseEvent, id: number) {
  e.stopPropagation();
  const pathMatch = window.location.pathname.match(/^(\/[^/]+)/);
  const basePath = pathMatch ? pathMatch[1] : "";
  const shareUrl = `${window.location.origin}${basePath}/community/post/${id}`;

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
    } catch {
      document.body.removeChild(textArea);
      return false;
    }
  };

  if (navigator.share) {
    try {
      await navigator.share({ url: shareUrl });
      return;
    } catch (error: unknown) {
      if ((error as Error)?.name === "AbortError") return;
    }
  }

  try {
    await navigator.clipboard.writeText(shareUrl);
    toast.success("Link copied to clipboard");
    return;
  } catch {
    // Fall through to legacy method
  }

  if (copyToClipboardLegacy(shareUrl)) {
    toast.success("Link copied to clipboard");
  }
}

// Get discussion type styling
function getTypeStyle(type: string) {
  switch (type) {
    case "question":
      return {
        bg: "bg-[#d29922]/15",
        text: "text-[#d29922]",
        border: "border-[#d29922]/30",
      };
    case "collab":
      return {
        bg: "bg-[#a371f7]/15",
        text: "text-[#a371f7]",
        border: "border-[#a371f7]/30",
      };
    case "news":
      return {
        bg: "bg-[#3fb950]/15",
        text: "text-[#3fb950]",
        border: "border-[#3fb950]/30",
      };
    default:
      return {
        bg: "bg-[#58a6ff]/15",
        text: "text-[#58a6ff]",
        border: "border-[#58a6ff]/30",
      };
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
  isPinned = false,
}: CommunityPostCardProps) {
  const router = useRouter();
  const communityColor = explicitColor || getCommunityColor(communityName);
  const sanitizedContent = sanitizeContent(content);
  const typeStyle = getTypeStyle(discussionType);

  return (
    <div
      onClick={() => router.push(`/community/post/${id}`)}
      className="group bg-[#0d1117] border border-[#21262d] rounded-md hover:border-[#30363d] transition-all duration-150 cursor-pointer hover:scale-[1.01] hover:shadow-lg hover:shadow-black/20"
    >
      <div className="p-4">
        {/* Title row */}
        <div className="flex items-start gap-2 mb-2">
          <div className="flex items-center gap-2 flex-1">
            {isPinned && (
              <Pin className="w-3.5 h-3.5 text-[#58a6ff] shrink-0" fill="currentColor" />
            )}
            <h3 className="font-semibold text-[#e6edf3] text-sm leading-snug group-hover:text-[#58a6ff] transition-colors">
              {title}
            </h3>
          </div>

          {/* Type label */}
          <span
            className={cn(
              "shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wide border",
              typeStyle.bg,
              typeStyle.text,
              typeStyle.border,
            )}
          >
            {discussionType}
          </span>
        </div>

        {/* Meta row */}
        <div className="flex items-center gap-2 text-xs text-[#7d8590] mb-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              router.push(`/community/h/${communityName}`);
            }}
            className="font-medium text-white px-1.5 py-0.5 rounded-md transition-opacity hover:opacity-80"
            style={{ backgroundColor: communityColor }}
          >
            h/{communityName}
          </button>
          <span className="text-[#484f58]">·</span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              router.push(`/profile/${author}`);
            }}
            className="text-[#7d8590] hover:text-[#58a6ff] transition-colors"
          >
            {author}
          </button>
          <span className="text-[#484f58]">·</span>
          <span>{getTimeAgo(createdAt)}</span>
        </div>

        {/* Content preview */}
        <p className="text-xs text-[#7d8590] leading-relaxed line-clamp-2 overflow-hidden text-ellipsis mb-3">
          {sanitizedContent}
        </p>

        {/* Action bar */}
        <div className="flex items-center gap-3 pt-3 border-t border-[#21262d]">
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
            className="flex items-center gap-1.5 text-[#7d8590] hover:text-[#e6edf3] transition-all duration-150 text-xs hover:scale-110 active:scale-95"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="tabular-nums">{commentsCount}</span>
          </button>

          <button
            onClick={(e) => handleShare(e, id)}
            className="flex items-center gap-1.5 text-[#7d8590] hover:text-[#e6edf3] transition-all duration-150 text-xs ml-auto hover:scale-110 active:scale-95"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
