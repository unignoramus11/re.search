"use client";

import Image from "next/image";
import { Heart, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

interface SearchPostCardProps {
  id: number;
  content: string;
  likeCount: number;
  imageUrl?: string;
  paper?: {
    title: string;
    authors: string;
    category?: string;
  };
  author?: {
    username: string;
    full_name?: string;
  };
}

const gradients = [
  "from-purple-600 to-blue-600",
  "from-cyan-500 to-blue-500",
  "from-emerald-500 to-teal-500",
  "from-orange-500 to-red-500",
  "from-pink-500 to-rose-500",
  "from-indigo-500 to-purple-500",
  "from-amber-500 to-orange-500",
  "from-violet-500 to-fuchsia-500",
];

function getGradient(text: string): string {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash << 5) - hash + text.charCodeAt(i);
    hash = hash & hash;
  }
  return gradients[Math.abs(hash) % gradients.length];
}

export function SearchPostCard({
  id,
  content,
  likeCount,
  imageUrl,
  paper,
  author,
}: SearchPostCardProps) {
  const router = useRouter();
  const title = paper?.title || content.slice(0, 100);
  const gradient = getGradient(title);
  const category = paper?.category || "Research";

  return (
    <div
      onClick={() => router.push(`/post/${id}`)}
      className="group relative aspect-square bg-neutral-900 overflow-hidden cursor-pointer border border-neutral-800 hover:border-neutral-600 transition-all duration-200"
    >
      {/* Background Gradient */}
      <div
        className={cn(
          "absolute inset-0 bg-gradient-to-br opacity-30 group-hover:opacity-40 transition-opacity",
          gradient,
        )}
      />

      {/* Image overlay if available */}
      {imageUrl && (
        <div className="absolute inset-0">
          <Image
            src={imageUrl}
            alt=""
            className="w-full h-full object-cover opacity-40"
            fill
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
        </div>
      )}

      {/* Content */}
      <div className="absolute inset-0 p-3 flex flex-col justify-between">
        {/* Header */}
        <div className="flex items-start justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-white/80 bg-black/50 px-2 py-0.5 rounded-full backdrop-blur-sm flex items-center gap-1">
            <FileText className="w-3 h-3" />
            {category.slice(0, 10)}
          </span>
        </div>

        {/* Footer */}
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-white leading-tight line-clamp-3">
            {title}
          </h3>
          <div className="flex items-center justify-between text-[10px] text-white/60">
            <span className="line-clamp-1">
              {author?.full_name ||
                author?.username ||
                paper?.authors?.split(",")[0] ||
                "Anonymous"}
            </span>
            <span className="flex items-center gap-1">
              <Heart className="w-3 h-3" />
              {likeCount}
            </span>
          </div>
        </div>
      </div>

      {/* Hover overlay */}
      <div className="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity" />
    </div>
  );
}
