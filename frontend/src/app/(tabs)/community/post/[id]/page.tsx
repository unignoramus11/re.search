"use client";

import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { api, Discussion, Reply, MyCommunity } from "@/lib/api";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import rehypeRaw from "rehype-raw";
import "highlight.js/styles/github-dark.css";
import {
  Loader2,
  ArrowLeft,
  Send,
  MessageSquare,
  Share2,
  Lock,
  Reply as ReplyIcon,
  Trash2,
  Shield,
  Pin,
} from "lucide-react";
import { VoteControl } from "@/components/community/VoteControl";
import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import { getTimeAgo } from "@/lib/time";

async function handleShare() {
  const shareUrl = window.location.href;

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

// GitHub-style Comment Thread Component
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
  const isAuthor = currentUsername === reply.author_username;
  const canDelete = canModerate || isAuthor;

  return (
    <div className={cn(depth > 0 && "ml-4 pl-4 border-l-2 border-[#21262d]")}>
      <div className="py-3">
        {/* Comment header */}
        <div className="flex items-center gap-2 text-xs mb-2">
          <Link
            href={`/profile/${reply.author_username}`}
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
            className="font-semibold text-[#e6edf3] hover:text-[#58a6ff]"
          >
            {reply.author_username}
          </Link>
          <span className="text-[#484f58]">·</span>
          <span className="text-[#7d8590]">{getTimeAgo(reply.created_at)}</span>
        </div>

        {/* Comment content */}
        <p className="text-[#e6edf3] text-sm leading-relaxed">
          {reply.content}
        </p>

        {/* Comment actions */}
        <div className="flex items-center gap-3 mt-2">
          {!isLocked && (
            <button
              onClick={() => onReply(reply.id)}
              className="flex items-center gap-1.5 text-xs text-[#7d8590] hover:text-[#58a6ff] transition-all duration-150 py-1 hover:scale-110 active:scale-95"
            >
              <ReplyIcon className="w-3.5 h-3.5" />
              Reply
            </button>
          )}

          {canDelete && (
            <button
              onClick={() => onDelete(reply.id)}
              className="flex items-center gap-1.5 text-xs text-[#7d8590] hover:text-[#f85149] transition-all duration-150 py-1 hover:scale-110 active:scale-95"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          )}
        </div>
      </div>

      {/* Nested Replies */}
      {reply.replies && reply.replies.length > 0 && (
        <div className="mt-1">
          {reply.replies.map((childReply: Reply) => (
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
  const postId = params.id as string;
  const [commentText, setCommentText] = useState("");
  const [replyingTo, setReplyingTo] = useState<number | null>(null);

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

  const { data: userProfile } = useQuery({
    queryKey: ["user-profile"],
    queryFn: () => api.users.getProfile(),
  });

  const { data: myCommunities } = useQuery({
    queryKey: ["my-communities"],
    queryFn: () => api.communities.getMy(),
  });

  const canModerate = useMemo(() => {
    if (myCommunities && discussion) {
      const thisCommunity = (myCommunities as MyCommunity[]).find(
        (c: MyCommunity) => c.id === discussion.community_id,
      );
      if (
        thisCommunity &&
        (thisCommunity.user_role === "moderator" ||
          thisCommunity.user_role === "admin")
      ) {
        return true;
      } else if (
        userProfile?.role === "super_admin" ||
        userProfile?.role === "admin"
      ) {
        return true;
      }
    }
    return false;
  }, [myCommunities, discussion, userProfile]);

  const currentUsername = userProfile?.username;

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
      <div className="flex justify-center py-20 bg-[#010409] min-h-full">
        <Loader2 className="w-6 h-6 animate-spin text-[#7d8590]" />
      </div>
    );
  }

  if (!discussion)
    return (
      <div className="text-[#e6edf3] p-10 bg-[#010409] min-h-full">
        <div className="max-w-3xl mx-auto text-center py-20">
          <h1 className="text-xl font-semibold mb-2">Discussion not found</h1>
          <p className="text-[#7d8590]">
            The discussion you&apos;re looking for doesn&apos;t exist.
          </p>
        </div>
      </div>
    );

  return (
    <div className="min-h-full bg-[#010409] flex flex-col">
      {/* GitHub-style Header */}
      <div className="sticky top-0 z-20 bg-[#010409]/95 backdrop-blur-sm border-b border-[#21262d]">
        <div className="px-4 py-3 flex items-center gap-3 max-w-3xl mx-auto">
          <button
            onClick={() => router.back()}
            className="text-[#7d8590] hover:text-[#e6edf3] hover:bg-[#21262d] p-2 rounded-md transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-semibold text-[#e6edf3] text-sm">Discussion</h1>
            <p className="text-xs text-[#7d8590]">
              {discussion.reply_count || 0}{" "}
              {(discussion.reply_count || 0) === 1 ? "comment" : "comments"}
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Main Post */}
        <div className="border-b border-[#21262d] bg-[#0d1117]">
          <div className="px-4 py-5 max-w-3xl mx-auto">
            {/* Post header */}
            <div className="flex items-center gap-2 mb-4 text-sm flex-wrap">
              <button
                onClick={() =>
                  router.push(`/community/h/${discussion.community_name}`)
                }
                className="font-medium text-white px-2 py-0.5 rounded-md transition-opacity hover:opacity-80"
                style={{
                  backgroundColor: discussion.community_color || "#30363d",
                }}
              >
                h/{discussion.community_name}
              </button>
              <span className="text-[#484f58]">·</span>
              <button
                onClick={() =>
                  router.push(`/profile/${discussion.author_username}`)
                }
                className="text-[#7d8590] hover:text-[#58a6ff] transition-colors text-xs"
              >
                {discussion.author_username}
              </button>
              <span className="text-[#484f58]">·</span>
              <span className="text-[#7d8590] text-xs">
                {getTimeAgo(discussion.created_at)}
              </span>
              {discussion.is_pinned && (
                <>
                  <span className="text-[#484f58]">·</span>
                  <span className="flex items-center gap-1 text-[#58a6ff] text-xs">
                    <Pin className="w-3 h-3" fill="currentColor" />
                    Pinned
                  </span>
                </>
              )}
              {discussion.is_locked && (
                <>
                  <span className="text-[#484f58]">·</span>
                  <span className="flex items-center gap-1 text-[#d29922] text-xs">
                    <Lock className="w-3 h-3" />
                    Locked
                  </span>
                </>
              )}
            </div>

            {/* Post title */}
            <h1 className="text-xl font-semibold text-[#e6edf3] mb-4 leading-snug">
              {discussion.title}
            </h1>

            {/* Post content with GitHub prose styling */}
            <div className="prose prose-invert prose-sm max-w-none wrap-break-word overflow-x-hidden prose-headings:text-[#e6edf3] prose-p:text-[#7d8590] prose-p:leading-relaxed prose-strong:text-[#e6edf3] prose-code:text-[#79c0ff] prose-code:bg-[#161b22] prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-pre:bg-[#161b22] prose-pre:border prose-pre:border-[#30363d] prose-a:text-[#58a6ff] prose-li:text-[#7d8590] **:wrap-break-word **:whitespace-normal">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeRaw, rehypeHighlight]}
                components={{
                  a: ({ href, ...props }) => (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      {...props}
                    />
                  ),
                }}
              >
                {discussion.content}
              </ReactMarkdown>
            </div>
          </div>

          {/* Action Bar */}
          <div className="px-4 py-3 border-t border-[#21262d] bg-[#0d1117]">
            <div className="flex items-center gap-2 max-w-3xl mx-auto">
              <VoteControl
                initialUpvotes={discussion.upvotes}
                initialDownvotes={discussion.downvotes}
                targetId={discussion.id}
                initialUserVote={discussion.user_vote}
                orientation="horizontal"
              />

              <button className="flex items-center gap-1.5 text-[#7d8590] px-2 py-1 rounded-md text-xs hover:text-[#e6edf3] hover:bg-[#21262d] transition-all duration-150 hover:scale-110 active:scale-95">
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{discussion.reply_count}</span>
              </button>

              <button
                onClick={() => handleShare()}
                className="flex items-center gap-1.5 text-[#7d8590] hover:text-[#e6edf3] hover:bg-[#21262d] px-2 py-1 rounded-md transition-all duration-150 text-xs hover:scale-110 active:scale-95"
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Comments Section */}
        <div className="px-4 py-5 max-w-3xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#e6edf3]">Comments</h2>
            {canModerate && (
              <div className="flex items-center gap-1.5 text-[#3fb950] text-xs">
                <Shield className="w-3.5 h-3.5" />
                <span>Moderator</span>
              </div>
            )}
          </div>

          {loadingReplies ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-[#7d8590]" />
            </div>
          ) : replies?.length === 0 ? (
            <div className="text-center py-12 border border-[#21262d] rounded-md bg-[#0d1117]">
              <MessageSquare className="w-10 h-10 mx-auto mb-3 text-[#484f58]" />
              <p className="text-sm text-[#7d8590]">No comments yet</p>
              <p className="text-xs mt-1 text-[#484f58]">
                Start the conversation!
              </p>
            </div>
          ) : (
            <div className="space-y-1 border border-[#21262d] rounded-md bg-[#0d1117] divide-y divide-[#21262d]">
              {replies?.map((reply: Reply) => (
                <div key={reply.id} className="px-4">
                  <CommentThread
                    reply={reply}
                    depth={0}
                    onReply={handleReplyToComment}
                    onDelete={handleDeleteReply}
                    isLocked={discussion?.is_locked || false}
                    canModerate={canModerate}
                    currentUsername={currentUsername}
                    getTimeAgo={getTimeAgo}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Comment Input - Floating at bottom */}
      <div className="sticky bottom-0 left-0 right-0 z-40 bg-[#010409] border-t border-[#21262d] px-4 py-3">
        <div className="max-w-3xl mx-auto">
          {discussion.is_locked ? (
            <div className="flex items-center justify-center gap-2 text-[#7d8590] py-2">
              <Lock className="w-4 h-4" />
              <span className="text-sm">This discussion is locked</span>
            </div>
          ) : (
            <>
              {replyingTo && (
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs text-[#7d8590]">
                    Replying to a comment
                  </span>
                  <button
                    onClick={cancelReply}
                    className="text-xs text-[#f85149] hover:text-[#ff7b72] font-medium transition-all duration-150 hover:scale-110 active:scale-95"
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
                  className="flex-1 bg-[#0d1117] border border-[#30363d] rounded-md px-3 py-2 text-sm text-[#e6edf3] placeholder:text-[#484f58] focus:outline-none focus:border-[#58a6ff] focus:ring-1 focus:ring-[#58a6ff] focus:scale-[1.01] transition-all duration-150"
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
                  className={cn(
                    "px-3 py-2 rounded-md transition-all duration-150 flex items-center justify-center",
                    !commentText.trim()
                      ? "bg-[#21262d] text-[#484f58] cursor-not-allowed"
                      : "bg-white text-black hover:bg-white/90 hover:scale-110 active:scale-95 hover:shadow-lg hover:shadow-white/10",
                  )}
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
