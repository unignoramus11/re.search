"use client";

import { Play, Headphones, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

interface SearchPodcastCardProps {
  id: number;
  title: string;
  description?: string;
  duration?: number;
  audioUrl?: string;
  paper?: {
    title: string;
    authors: string;
  };
}

const gradients = [
  "from-green-500 to-emerald-600",
  "from-violet-500 to-purple-600",
  "from-orange-500 to-red-500",
  "from-cyan-500 to-blue-600",
  "from-pink-500 to-rose-600",
  "from-amber-500 to-yellow-600",
];

function getGradient(text: string): string {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) - hash) + text.charCodeAt(i);
    hash = hash & hash;
  }
  return gradients[Math.abs(hash) % gradients.length];
}

function formatDuration(seconds?: number): string {
  if (!seconds) return "--:--";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function SearchPodcastCard({
  id,
  title,
  description,
  duration,
  audioUrl,
  paper,
}: SearchPodcastCardProps) {
  const router = useRouter();
  const gradient = getGradient(title);

  return (
    <div
      onClick={() => router.push(`/podcasts?id=${id}`)}
      className="group flex items-center gap-4 p-3 bg-neutral-900/50 hover:bg-neutral-800/70 border border-neutral-800 hover:border-neutral-700 rounded-xl cursor-pointer transition-all duration-200"
    >
      {/* Album Art */}
      <div className={cn(
        "relative w-16 h-16 rounded-xl bg-gradient-to-br flex-shrink-0 flex items-center justify-center overflow-hidden",
        gradient
      )}>
        <Headphones className="w-7 h-7 text-white/80" />
        {/* Play overlay */}
        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <div className="w-8 h-8 rounded-full bg-white/90 flex items-center justify-center">
            <Play className="w-4 h-4 text-black fill-black ml-0.5" />
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <h3 className="text-sm font-semibold text-white line-clamp-1 group-hover:text-white/90">
          {title}
        </h3>
        <p className="text-xs text-neutral-400 line-clamp-1 mt-0.5">
          {description || paper?.title || "Research Podcast"}
        </p>
        
        {/* Meta */}
        <div className="flex items-center gap-3 mt-2 text-[11px] text-neutral-500">
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {formatDuration(duration)}
          </span>
          {paper?.authors && (
            <span className="line-clamp-1">
              {paper.authors.split(",")[0]}
            </span>
          )}
        </div>
      </div>

      {/* Play button */}
      <button 
        onClick={(e) => { e.stopPropagation(); }}
        className="flex-shrink-0 w-10 h-10 rounded-full bg-green-500 hover:bg-green-400 flex items-center justify-center transition-colors"
      >
        <Play className="w-5 h-5 text-black fill-black ml-0.5" />
      </button>
    </div>
  );
}
