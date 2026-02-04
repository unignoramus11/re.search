"use client";

import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Loader2,
  ArrowLeft,
  Send,
  MessageSquare,
  Share2,
  Bookmark,
  MoreHorizontal,
  Lock,
  Reply as ReplyIcon,
  Trash2,
  Shield,
} from "lucide-react";
import { VoteControl } from "@/components/community/VoteControl";
import { useState, useEffect } from "react";

interface Discussion {
  id: number;
  title: string;
  content: string;
  author_username: string;
  community_id: number;
  community_name: string;
  upvotes: number;
  downvotes: number;
  user_vote?: "up" | "down" | null;
  reply_count: number;
  is_pinned?: boolean;
  is_locked?: boolean;
  created_at: string;
}

interface Reply {
  id: number;
  content: string;
  author_username: string;
  created_at: string;
  parent_reply_id?: number | null;
  replies?: Reply[]; // Nested replies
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

async function handleShare(discussion: Discussion) {
  const shareUrl = window.location.href;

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

// Recursive Comment Component
function CommentThread({
  reply,
  depth = 0,
  onReply,
  onDelete,
  isLocked,
  canModerate,
  currentUsername,
  getTimeAgo,
}: {
  reply: Reply;
  depth?: number;
  onReply: (parentId: number) => void;
  onDelete: (replyId: number) => void;
  isLocked: boolean;
  canModerate: boolean;
  currentUsername?: string;
  getTimeAgo: (date: string) => string;
}) {
  const maxDepth = 4; // Max nesting level for visual clarity
  const isAuthor = currentUsername === reply.author_username;
  const canDelete = canModerate || isAuthor;

  return (
    <div
      className={`${depth > 0 ? "ml-4 pl-3 border-l border-neutral-800" : ""}`}
    >
      <div className="py-2">
        <div className="flex items-center gap-2 text-xs text-neutral-400 mb-1.5">
          <Link
            href={`/profile/${reply.author_username}`}
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
            className="font-semibold text-white hover:underline"
          >
            {reply.author_username}
          </Link>
          <span className="text-neutral-600">•</span>
          <span className="text-neutral-500">
            {getTimeAgo(reply.created_at)}
          </span>
        </div>

        <p className="text-white/90 text-sm leading-relaxed">{reply.content}</p>

        <div className="flex items-center gap-3 mt-2">
          {!isLocked && (
            <button
              onClick={() => onReply(reply.id)}
              className="flex items-center gap-1 text-xs text-neutral-500 hover:text-neutral-300 transition-colors"
            >
              <ReplyIcon className="w-3 h-3" />
              Reply
            </button>
          )}

          {canDelete && (
            <button
              onClick={() => onDelete(reply.id)}
              className="flex items-center gap-1 text-xs text-red-500/70 hover:text-red-400 transition-colors"
            >
              <Trash2 className="w-3 h-3" />
              Delete
            </button>
          )}
        </div>
      </div>

      {/* Nested Replies */}
      {reply.replies && reply.replies.length > 0 && (
        <div className="mt-1">
          {reply.replies.map((childReply) => (
            <CommentThread
              key={childReply.id}
              reply={childReply}
              depth={depth + 1}
              onReply={onReply}
              onDelete={onDelete}
              isLocked={isLocked}
              canModerate={canModerate}
              currentUsername={currentUsername}
              getTimeAgo={getTimeAgo}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function PostDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const postId = params.id as string;
  const [commentText, setCommentText] = useState("");
  const [replyingTo, setReplyingTo] = useState<number | null>(null); // parent_reply_id
  const [canModerate, setCanModerate] = useState(false);
  const [currentUsername, setCurrentUsername] = useState<string | undefined>();

  const { data: discussion, isLoading: loadingDiscussion } =
    useQuery<Discussion>({
      queryKey: ["discussion", postId],
      queryFn: async () =>
        api.discussions.getById(parseInt(postId)) as Promise<Discussion>,
      enabled: !!postId,
    });

  const {
    data: replies,
    isLoading: loadingReplies,
    refetch: refetchReplies,
  } = useQuery<Reply[]>({
    queryKey: ["replies", postId],
    queryFn: () => fetchReplies(postId),
    enabled: !!postId,
  });

  // Get user profile to check if they can moderate
  const { data: userProfile } = useQuery({
    queryKey: ["user-profile"],
    queryFn: () => api.users.getProfile(),
  });

  // Get user's communities to check mod status
  const { data: myCommunities } = useQuery({
    queryKey: ["my-communities"],
    queryFn: () => api.communities.getMy(),
  });

  // Check if user can moderate this community
  useEffect(() => {
    if (userProfile) {
      setCurrentUsername(userProfile.username);
    }
    if (myCommunities && discussion) {
      const thisCommunity = myCommunities.find(
        (c: any) => c.id === discussion.community_id,
      );
      if (
        thisCommunity &&
        (thisCommunity.user_role === "moderator" ||
          thisCommunity.user_role === "admin")
      ) {
        setCanModerate(true);
      } else if (
        userProfile?.role === "super_admin" ||
        userProfile?.role === "admin"
      ) {
        setCanModerate(true);
      }
    }
  }, [myCommunities, discussion, userProfile]);

  const fetchReplies = async (id: string): Promise<Reply[]> => {
    return api.replies.getForDiscussion(parseInt(id));
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    try {
      await api.replies.create(
        parseInt(postId),
        commentText,
        replyingTo || undefined,
      );
      setCommentText("");
      setReplyingTo(null);
      refetchReplies();
    } catch (err) {
      console.error(err);
    }
  };

  const handleReplyToComment = (parentId: number) => {
    setReplyingTo(parentId);
    // Focus on input
    const input = document.querySelector(
      'input[placeholder*="comment"]',
    ) as HTMLInputElement;
    if (input) input.focus();
  };

  const handleDeleteReply = async (replyId: number) => {
    if (!confirm("Are you sure you want to delete this comment?")) return;

    try {
      await api.replies.delete(replyId);
      refetchReplies();
    } catch (err) {
      console.error("Failed to delete reply:", err);
      alert("Failed to delete comment");
    }
  };

  const cancelReply = () => {
    setReplyingTo(null);
  };

  if (loadingDiscussion) {
    return (
      <div className="flex justify-center py-20 bg-black min-h-full">
        <Loader2 className="w-8 h-8 animate-spin text-neutral-500" />
      </div>
    );
  }

  if (!discussion) return <div className="text-white p-10">Post not found</div>;

  return (
    <div className="min-h-full bg-black flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-lg border-b border-neutral-800 px-4 py-3 flex items-center gap-3">
        <button
          onClick={() => router.back()}
          className="text-white hover:bg-white/10 p-1.5 rounded-full transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="font-bold text-white text-base">Thread</h1>
          <p className="text-xs text-neutral-500">
            {discussion.reply_count} comments
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pb-4">
        {/* Main Post */}
        <div className="bg-neutral-900/50 border-b border-neutral-800">
          {/* Post Header */}
          <div className="px-4 pt-4 pb-3">
            <div className="flex items-center gap-1.5 mb-3 text-sm">
              <button
                onClick={() =>
                  router.push(`/community/h/${discussion.community_name}`)
                }
                className="font-bold text-white hover:underline"
              >
                h/{discussion.community_name}
              </button>
              <span className="text-neutral-500">•</span>
              <span className="text-neutral-400 text-xs">
                <button
                  onClick={() =>
                    router.push(`/profile/${discussion.author_username}`)
                  }
                  className="hover:text-white hover:underline transition-colors"
                >
                  u/{discussion.author_username}
                </button>{" "}
                • {getTimeAgo(discussion.created_at)}
              </span>
            </div>

            <h1 className="text-xl font-bold text-white mb-3 leading-tight">
              {discussion.title}
            </h1>
            <div className="text-white/90 text-[15px] leading-relaxed whitespace-pre-wrap">
              {discussion.content}
            </div>
          </div>

          {/* Action Bar - Horizontal Vote Controls */}
          <div className="px-4 py-3 flex items-center gap-2 border-t border-neutral-800">
            <VoteControl
              initialUpvotes={discussion.upvotes}
              initialDownvotes={discussion.downvotes}
              targetId={discussion.id}
              initialUserVote={discussion.user_vote}
              orientation="horizontal"
            />

            <button className="flex items-center gap-1.5 text-neutral-400 hover:bg-neutral-700/50 px-3 py-1.5 rounded-full transition-colors text-xs font-medium">
              <MessageSquare className="w-4 h-4" />
              <span>{discussion.reply_count}</span>
            </button>

            <button
              onClick={() => handleShare(discussion)}
              className="flex items-center gap-1.5 text-neutral-400 hover:bg-neutral-700/50 px-3 py-1.5 rounded-full transition-colors text-xs font-medium"
            >
              <Share2 className="w-4 h-4" />
              <span>Share</span>
            </button>

            {discussion.is_locked && (
              <div className="flex items-center gap-1 text-amber-500 ml-2">
                <Lock className="w-4 h-4" />
                <span className="text-xs">Locked</span>
              </div>
            )}
          </div>
        </div>

        {/* Comments Section */}
        <div className="px-4 py-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-neutral-400">Comments</h2>
            {canModerate && (
              <div className="flex items-center gap-1 text-green-400 text-xs">
                <Shield className="w-3 h-3" />
                <span>Moderator</span>
              </div>
            )}
          </div>

          {loadingReplies ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-neutral-500" />
            </div>
          ) : replies?.length === 0 ? (
            <div className="text-center py-8 text-neutral-500 text-sm">
              No comments yet. Be the first to comment!
            </div>
          ) : (
            <div className="space-y-2">
              {replies?.map((reply) => (
                <CommentThread
                  key={reply.id}
                  reply={reply}
                  depth={0}
                  onReply={handleReplyToComment}
                  onDelete={handleDeleteReply}
                  isLocked={discussion?.is_locked || false}
                  canModerate={canModerate}
                  currentUsername={currentUsername}
                  getTimeAgo={getTimeAgo}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Comment Input - Sticky at bottom */}
      <div className="sticky bottom-3 left-0 right-0 z-40 bg-neutral-900/95 backdrop-blur-lg border-t border-neutral-800 w-full">
        {discussion.is_locked ? (
          <div className="p-4 flex items-center justify-center gap-2 text-neutral-500">
            <Lock className="w-4 h-4" />
            <span className="text-sm">This discussion is locked</span>
          </div>
        ) : (
          <div className="p-3">
            {replyingTo && (
              <div className="flex items-center gap-2 mb-2 px-1">
                <span className="text-xs text-neutral-400">
                  Replying to a comment
                </span>
                <button
                  onClick={cancelReply}
                  className="text-xs text-red-400 hover:text-red-300"
                >
                  Cancel
                </button>
              </div>
            )}
            <div className="flex gap-2">
              <input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={
                  replyingTo ? "Write a reply..." : "Add a comment..."
                }
                className="flex-1 bg-neutral-800 border border-neutral-700 rounded-full px-4 py-2 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-neutral-600 transition-colors"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (commentText.trim()) handleSubmitComment(e);
                  }
                }}
              />
              <button
                onClick={handleSubmitComment}
                disabled={!commentText.trim()}
                className="bg-orange-500 hover:bg-orange-600 text-white p-2.5 rounded-full disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
