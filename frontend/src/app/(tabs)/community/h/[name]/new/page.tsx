"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ArrowLeft, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const DISCUSSION_TYPES = [
  {
    value: "general",
    label: "General",
    description: "Share thoughts, news, or updates",
  },
  {
    value: "question",
    label: "Question",
    description: "Ask the community for help",
  },
  {
    value: "collab",
    label: "Collaboration",
    description: "Looking for collaborators",
  },
  {
    value: "news",
    label: "News",
    description: "Share announcements or discoveries",
  },
];

export default function NewPostPage() {
  const params = useParams();
  const router = useRouter();
  const communityName = params.name as string;

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [discussionType, setDiscussionType] = useState("general");
  const [error, setError] = useState<string | null>(null);

  // Fetch community info by name
  const { data: community, isLoading: loadingCommunity } = useQuery({
    queryKey: ["community", communityName],
    queryFn: () => api.communities.getById(communityName),
    enabled: !!communityName,
  });

  // Create discussion mutation
  const createMutation = useMutation({
    mutationFn: (data: {
      title: string;
      content: string;
      discussion_type: string;
    }) => api.discussions.create(community!.id, data),
    onSuccess: (data: { id: number }) => {
      router.push(`/community/post/${data.id}`);
    },
    onError: (err: { message?: string }) => {
      if (err.message?.includes("401")) {
        router.push("/auth");
      } else {
        setError(err.message || "Failed to create post");
      }
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Title is required");
      return;
    }
    if (!content.trim()) {
      setError("Content is required");
      return;
    }

    createMutation.mutate({
      title: title.trim(),
      content: content.trim(),
      discussion_type: discussionType,
    });
  };

  if (loadingCommunity) {
    return (
      <div className="flex justify-center py-20 bg-black min-h-full">
        <Loader2 className="w-8 h-8 animate-spin text-[#484f58]" />
      </div>
    );
  }

  return (
    <div className="min-h-full bg-black pb-24">
      {/* Header */}
      <div
        className="sticky top-0 z-20 bg-black/95 backdrop-blur-xl border-b"
        style={{
          borderBottomColor: community?.color
            ? `${community.color}80`
            : "#21262d",
        }}
      >
        <div className="px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="text-[#e6edf3] hover:bg-[#21262d]/50 active:bg-[#21262d] p-2 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h1 className="font-semibold text-[#e6edf3] text-base">
              Create Post
            </h1>
            <p className="text-xs text-[#6e7681]">
              in h/{community?.name || communityName}
            </p>
          </div>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="p-4 max-w-2xl mx-auto space-y-5">
        {/* Error Alert */}
        {error && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-rose-300 text-sm">
            {error}
          </div>
        )}

        {/* Discussion Type */}
        <div>
          <label className="block text-sm font-medium text-[#e6edf3] mb-2.5">
            Post Type
          </label>
          <div className="grid grid-cols-2 gap-2">
            {DISCUSSION_TYPES.map((type) => (
              <button
                key={type.value}
                type="button"
                onClick={() => setDiscussionType(type.value)}
                className={cn(
                  "p-3 rounded-xl border text-left transition-all duration-150",
                  discussionType === type.value
                    ? "text-[#e6edf3]"
                    : "bg-black border-[#30363d] text-[#8b949e] hover:border-[#3d444d] hover:text-[#c9d1d9] active:border-[#484f58] active:text-[#e6edf3]",
                )}
                style={{
                  ...(discussionType === type.value && community?.color
                    ? {
                        backgroundColor: `${community.color}10`,
                        borderColor: `${community.color}40`,
                      }
                    : {}),
                }}
              >
                <div className="font-medium text-sm">{type.label}</div>
                <div className="text-xs opacity-70 mt-0.5">
                  {type.description}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Title */}
        <div>
          <label className="block text-sm font-medium text-[#e6edf3] mb-2">
            Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="An interesting title for your post..."
            maxLength={300}
            className="w-full px-4 py-3 bg-black border rounded-xl text-[#e6edf3] placeholder:text-[#6e7681] focus:outline-none transition-colors"
            style={{
              borderColor: "#30363d",
            }}
            onFocus={(e) => {
              if (community?.color)
                e.currentTarget.style.borderColor = `${community.color}80`;
            }}
            onBlur={(e) => {
              e.currentTarget.style.borderColor = "#30363d";
            }}
          />
          <p className="text-xs text-[#6e7681] mt-1.5 text-right">
            {title.length}/300
          </p>
        </div>

        {/* Content */}
        <div>
          <label className="block text-sm font-medium text-[#e6edf3] mb-2">
            Content
          </label>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write your post content here..."
            rows={8}
            className="w-full px-4 py-3 bg-black border rounded-xl text-[#e6edf3] placeholder:text-[#6e7681] focus:outline-none transition-colors resize-none leading-relaxed"
            style={{
              borderColor: "#30363d",
            }}
            onFocus={(e) => {
              if (community?.color)
                e.currentTarget.style.borderColor = `${community.color}80`;
            }}
            onBlur={(e) => {
              e.currentTarget.style.borderColor = "#30363d";
            }}
          />
        </div>

        {/* Submit Button */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={
              createMutation.isPending || !title.trim() || !content.trim()
            }
            className="w-full disabled:bg-[#21262d] disabled:text-[#484f58] disabled:cursor-not-allowed text-white font-medium py-3 px-4 rounded-xl transition-all duration-150 flex items-center justify-center gap-2 active:scale-[0.98]"
            style={{
              backgroundColor: community?.color || "#10b981",
              opacity:
                createMutation.isPending || !title.trim() || !content.trim()
                  ? 0.4
                  : 0.9,
            }}
            onMouseEnter={(e) => {
              if (!createMutation.isPending && title.trim() && content.trim()) {
                e.currentTarget.style.opacity = "1";
              }
            }}
            onMouseLeave={(e) => {
              if (!createMutation.isPending && title.trim() && content.trim()) {
                e.currentTarget.style.opacity = "0.9";
              }
            }}
          >
            {createMutation.isPending ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Posting...
              </>
            ) : (
              "Post"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
