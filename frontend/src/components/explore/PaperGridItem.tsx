"use client";

import Image from "next/image";
import { FileText } from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

interface PaperGridItemProps {
  title: string;
  category: string;
  authors: string;
  publishedDate?: string;
  url: string;
  postId?: number | null;
  imageUrl?: string | null;
}

// Extract arxiv ID from various arxiv URL formats
function extractArxivId(url: string): string | null {
  if (!url) return null;
  const match = url.match(/arxiv\.org\/(?:abs|pdf)\/([\.\w]+)/);
  return match ? match[1].replace(".pdf", "") : null;
}

export function PaperGridItem({
  title,
  category,
  authors,
  url,
  postId,
  imageUrl,
}: PaperGridItemProps) {
  const router = useRouter();

  // Generate a deterministic gradient based on title length or char codes for visual variety
  const getGradient = (text: string) => {
    const gradients = [
      "from-purple-600 to-blue-600",
      "from-cyan-500 to-blue-500",
      "from-emerald-500 to-teal-500",
      "from-orange-500 to-red-500",
      "from-pink-500 to-rose-500",
      "from-indigo-500 to-purple-500",
    ];
    const index = text.length % gradients.length;
    return gradients[index];
  };

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    const arxivId = extractArxivId(url);
    if (postId) {
      // Navigate to the post page if post exists
      router.push(`/post/${postId}`);
    } else if (arxivId) {
      // Navigate to in-app paper viewer
      router.push(`/paper/${arxivId}`);
    } else {
      // Fallback: open in new tab
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div
      onClick={handleClick}
      className="group relative aspect-square bg-ig-elevated overflow-hidden border border-ig-stroke block cursor-pointer"
    >
      {/* Background Gradient / Visual */}
      {imageUrl ? (
        <div className="absolute inset-0">
          <Image
            src={imageUrl}
            alt={title}
            className="w-full h-full object-cover opacity-60 group-hover:opacity-70 transition-opacity"
            fill
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent" />
        </div>
      ) : (
        <div
          className={cn(
            "absolute inset-0 bg-gradient-to-br opacity-20 group-hover:opacity-30 transition-opacity",
            getGradient(title),
          )}
        />
      )}

      <div className="absolute inset-0 p-3 flex flex-col justify-between">
        <div className="flex justify-between items-start">
          <span className="text-[10px] font-bold uppercase tracking-wider text-white/70 bg-black/50 px-1.5 py-0.5 rounded backdrop-blur-sm">
            {category}
          </span>
          <FileText className="w-4 h-4 text-white/50" />
        </div>

        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-white leading-tight line-clamp-3 group-hover:underline decoration-white/50 underline-offset-2">
            {title}
          </h3>
          <p className="text-[10px] text-white/60 line-clamp-1">{authors}</p>
        </div>
      </div>
    </div>
  );
}
