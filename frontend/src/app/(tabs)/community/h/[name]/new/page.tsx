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
    onSuccess: (data: any) => {
      router.push(`/community/post/${data.id}`);
    },
    onError: (err: any) => {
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
        <Loader2 className="w-8 h-8 animate-spin text-neutral-500" />
      </div>
    );
  }

  return (
    <div className="min-h-full bg-black pb-24">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-neutral-900/95 backdrop-blur-lg border-b border-neutral-800">
        <div className="px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="text-white hover:bg-white/10 p-1.5 rounded-full transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h1 className="font-bold text-white text-base">Create Post</h1>
            <p className="text-xs text-neutral-500">
              in h/{community?.name || communityName}
            </p>
          </div>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="p-4 max-w-2xl mx-auto space-y-4">
        {/* Error Alert */}
        {error && (
          <div className="p-3 bg-red-900/20 border border-red-500/50 rounded-lg text-red-200 text-sm">
            {error}
          </div>
        )}

        {/* Discussion Type */}
        <div>
          <label className="block text-sm font-medium text-neutral-300 mb-2">
            Post Type
          </label>
          <div className="grid grid-cols-2 gap-2">
            {DISCUSSION_TYPES.map((type) => (
              <button
                key={type.value}
                type="button"
                onClick={() => setDiscussionType(type.value)}
                className={cn(
                  "p-3 rounded-lg border text-left transition-all",
                  discussionType === type.value
                    ? "bg-orange-500/20 border-orange-500/50 text-white"
                    : "bg-neutral-900 border-neutral-700 text-neutral-400 hover:border-neutral-600",
                )}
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
          <label className="block text-sm font-medium text-neutral-300 mb-2">
            Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="An interesting title for your post..."
            maxLength={300}
            className="w-full px-4 py-3 bg-neutral-900 border border-neutral-700 rounded-lg text-white placeholder:text-neutral-500 focus:outline-none focus:border-neutral-500 transition-colors"
          />
          <p className="text-xs text-neutral-500 mt-1 text-right">
            {title.length}/300
          </p>
        </div>

        {/* Content */}
        <div>
          <label className="block text-sm font-medium text-neutral-300 mb-2">
            Content
          </label>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write your post content here..."
            rows={8}
            className="w-full px-4 py-3 bg-neutral-900 border border-neutral-700 rounded-lg text-white placeholder:text-neutral-500 focus:outline-none focus:border-neutral-500 transition-colors resize-none"
          />
        </div>

        {/* Submit Button */}
        <div className="pt-4">
          <button
            type="submit"
            disabled={
              createMutation.isPending || !title.trim() || !content.trim()
            }
            className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-neutral-700 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-full transition-colors flex items-center justify-center gap-2"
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
