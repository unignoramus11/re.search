"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ArrowLeft, Loader2, MessageSquare, HelpCircle, Users, Megaphone } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const DISCUSSION_TYPES = [
  {
    value: "general",
    label: "General",
    description: "Share thoughts, news, or updates",
    icon: MessageSquare,
    color: "text-[#58a6ff]",
    bgActive: "bg-[#58a6ff]/10 border-[#58a6ff]/40",
  },
  {
    value: "question",
    label: "Question",
    description: "Ask the community for help",
    icon: HelpCircle,
    color: "text-[#d29922]",
    bgActive: "bg-[#d29922]/10 border-[#d29922]/40",
  },
  {
    value: "collab",
    label: "Collaboration",
    description: "Looking for collaborators",
    icon: Users,
    color: "text-[#a371f7]",
    bgActive: "bg-[#a371f7]/10 border-[#a371f7]/40",
  },
  {
    value: "news",
    label: "News",
    description: "Share announcements or discoveries",
    icon: Megaphone,
    color: "text-[#3fb950]",
    bgActive: "bg-[#3fb950]/10 border-[#3fb950]/40",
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

  const { data: community, isLoading: loadingCommunity } = useQuery({
    queryKey: ["community", communityName],
    queryFn: () => api.communities.getById(communityName),
    enabled: !!communityName,
  });

  const createMutation = useMutation({
    mutationFn: (data: { title: string; content: string; discussion_type: string }) =>
      api.discussions.create(community!.id, data),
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
      <div className="flex justify-center py-20 bg-[#010409] min-h-full">
        <Loader2 className="w-6 h-6 animate-spin text-[#7d8590]" />
      </div>
    );
  }

  const selectedType = DISCUSSION_TYPES.find((t) => t.value === discussionType);

  return (
    <div className="min-h-full bg-[#010409] pb-4">
      {/* GitHub-style Header */}
      <div className="sticky top-0 z-20 bg-[#010409]/95 backdrop-blur-sm border-b border-[#21262d]">
        <div className="px-4 py-3 flex items-center gap-3 max-w-3xl mx-auto">
          <button
            onClick={() => router.back()}
            className="text-[#7d8590] hover:text-[#e6edf3] hover:bg-[#21262d] p-2 rounded-md transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h1 className="font-semibold text-[#e6edf3] text-base">
              New discussion
            </h1>
            <p className="text-xs text-[#7d8590]">
              in{" "}
              <span
                className="font-medium text-white px-1 py-0.5 rounded"
                style={{ backgroundColor: community?.color || "#30363d" }}
              >
                h/{community?.name || communityName}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="p-4 max-w-3xl mx-auto space-y-6">
        {/* Error Alert */}
        {error && (
          <div className="p-3 bg-[#f85149]/10 border border-[#f85149]/30 rounded-md text-[#f85149] text-sm">
            {error}
          </div>
        )}

        {/* Discussion Type - GitHub-style segmented control */}
        <div>
          <label className="block text-sm font-medium text-[#e6edf3] mb-3">
            Category
          </label>
          <div className="grid grid-cols-2 gap-2">
            {DISCUSSION_TYPES.map((type) => {
              const Icon = type.icon;
              const isSelected = discussionType === type.value;
              return (
                <button
                  key={type.value}
                  type="button"
                  onClick={() => setDiscussionType(type.value)}
                  className={cn(
                    "p-3 rounded-md border text-left transition-all duration-150 flex items-start gap-3",
                    "hover:scale-[1.02] active:scale-[0.98]",
                    isSelected
                      ? type.bgActive
                      : "bg-[#0d1117] border-[#30363d] hover:border-[#484f58]",
                  )}
                >
                  <Icon
                    className={cn(
                      "w-5 h-5 mt-0.5 shrink-0",
                      isSelected ? type.color : "text-[#7d8590]",
                    )}
                  />
                  <div>
                    <div
                      className={cn(
                        "font-medium text-sm",
                        isSelected ? type.color : "text-[#e6edf3]",
                      )}
                    >
                      {type.label}
                    </div>
                    <div className="text-xs text-[#7d8590] mt-0.5">
                      {type.description}
                    </div>
                  </div>
                </button>
              );
            })}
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
            placeholder="What's this discussion about?"
            maxLength={300}
            className="w-full px-3 py-2.5 bg-[#0d1117] border border-[#30363d] rounded-md text-[#e6edf3] placeholder:text-[#484f58] focus:outline-none focus:border-[#58a6ff] focus:ring-1 focus:ring-[#58a6ff] focus:scale-[1.01] transition-all duration-150 text-sm"
          />
          <div className="flex justify-end mt-1.5">
            <span className="text-xs text-[#7d8590]">
              {title.length}/300
            </span>
          </div>
        </div>

        {/* Content */}
        <div>
          <label className="block text-sm font-medium text-[#e6edf3] mb-2">
            Body
          </label>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Leave a comment"
            rows={10}
            className="w-full px-3 py-2.5 bg-[#0d1117] border border-[#30363d] rounded-md text-[#e6edf3] placeholder:text-[#484f58] focus:outline-none focus:border-[#58a6ff] focus:ring-1 focus:ring-[#58a6ff] focus:scale-[1.01] transition-all duration-150 resize-none leading-relaxed text-sm"
          />
          <p className="text-xs text-[#7d8590] mt-1.5">
            Markdown supported
          </p>
        </div>

        {/* Submit Button */}
        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => router.back()}
            className="px-4 py-2 rounded-md text-sm font-medium text-[#e6edf3] border border-[#30363d] hover:bg-[#21262d] transition-all duration-150 hover:scale-105 active:scale-95"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={
              createMutation.isPending || !title.trim() || !content.trim()
            }
            className={cn(
              "px-4 py-2 rounded-md text-sm font-medium transition-all duration-150 flex items-center justify-center gap-2",
              createMutation.isPending || !title.trim() || !content.trim()
                ? "bg-[#21262d] text-[#484f58] cursor-not-allowed"
                : "bg-[#238636] text-white hover:bg-[#2ea043] hover:scale-105 active:scale-95 hover:shadow-lg hover:shadow-[#238636]/20",
            )}
          >
            {createMutation.isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Creating...
              </>
            ) : (
              <>
                {selectedType && <selectedType.icon className="w-4 h-4" />}
                Start discussion
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
