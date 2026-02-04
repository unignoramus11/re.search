"use client";

import { Play, Heart, ThumbsDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import Image from "next/image";

interface SearchReelCardProps {
  id: number;
  caption?: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  likeCount: number;
  dislikeCount: number;
  paper?: {
    title: string;
    authors: string;
  };
}

const gradients = [
  "from-rose-500 to-pink-600",
  "from-violet-500 to-purple-600",
  "from-blue-500 to-indigo-600",
  "from-emerald-500 to-green-600",
  "from-orange-500 to-amber-600",
  "from-cyan-500 to-teal-600",
];

function getGradient(text: string): string {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) - hash) + text.charCodeAt(i);
    hash = hash & hash;
  }
  return gradients[Math.abs(hash) % gradients.length];
}

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

export function SearchReelCard({
  id,
  caption,
  videoUrl,
  thumbnailUrl,
  likeCount,
  dislikeCount,
  paper,
}: SearchReelCardProps) {
  const router = useRouter();
  const title = paper?.title || caption || "Research Reel";
  const gradient = getGradient(title);

  // Manually prefix basePath for API URLs (Image component only auto-prefixes static assets)
  const fullThumbnailUrl = thumbnailUrl
    ? (thumbnailUrl.startsWith('http') ? thumbnailUrl : `${basePath}${thumbnailUrl}`)
    : undefined;

  return (
    <div
      onClick={() => router.push(`/reels?id=${id}`)}
      className="group relative aspect-[9/16] bg-neutral-900 overflow-hidden cursor-pointer rounded-xl border border-neutral-800 hover:border-neutral-600 transition-all duration-200 hover:scale-[1.02]"
    >
      {/* Background */}
      {fullThumbnailUrl ? (
        <Image 
          src={fullThumbnailUrl} 
          alt="" 
          fill
          className="object-cover"
          unoptimized
        />
      ) : (
        <div className={cn(
          "absolute inset-0 bg-gradient-to-br opacity-50",
          gradient
        )} />
      )}

      {/* Dark overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/10" />

      {/* Play button */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-14 h-14 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center group-hover:bg-white/30 transition-all group-hover:scale-110">
          <Play className="w-7 h-7 text-white fill-white ml-1" />
        </div>
      </div>

      {/* Content */}
      <div className="absolute bottom-0 left-0 right-0 p-3 space-y-2">
        <h3 className="text-xs font-medium text-white line-clamp-2 leading-relaxed">
          {paper?.title || caption || "Research Reel"}
        </h3>
        
        {/* <div className="flex items-center gap-3 text-[10px] text-white/70">
          <span className="flex items-center gap-1">
            <Heart className="w-3 h-3" />
            {likeCount}
          </span>
          <span className="flex items-center gap-1">
            <ThumbsDown className="w-3 h-3" />
            {dislikeCount}
          </span>
        </div> */}
      </div>

      {/* Reel badge */}
      <div className="absolute top-2 right-2">
        <span className="text-[9px] font-bold uppercase tracking-wider text-white bg-black/50 px-2 py-0.5 rounded-full backdrop-blur-sm">
          Reel
        </span>
      </div>
    </div>
  );
}
