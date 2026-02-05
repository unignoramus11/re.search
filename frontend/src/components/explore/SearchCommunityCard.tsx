"use client";

import Image from "next/image";
import { Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

interface SearchCommunityCardProps {
  id: number;
  name: string;
  displayName: string;
  description?: string;
  iconUrl?: string;
  memberCount?: number;
  researchField?: string;
}

const communityColors = [
  "from-orange-500 to-red-500",
  "from-blue-500 to-indigo-500",
  "from-green-500 to-emerald-500",
  "from-purple-500 to-pink-500",
  "from-yellow-500 to-orange-500",
  "from-cyan-500 to-blue-500",
  "from-rose-500 to-pink-500",
  "from-teal-500 to-green-500",
];

function getCommunityColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash = hash & hash;
  }
  return communityColors[Math.abs(hash) % communityColors.length];
}

function formatMemberCount(count: number): string {
  if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
  return count.toString();
}

export function SearchCommunityCard({
  name,
  displayName,
  description,
  iconUrl,
  memberCount = 0,
  researchField,
}: SearchCommunityCardProps) {
  const router = useRouter();
  const communityColor = getCommunityColor(name);

  return (
    <div
      onClick={() => router.push(`/community/h/${name}`)}
      className="group flex items-center gap-3 p-3 bg-neutral-900/50 hover:bg-neutral-800/70 border border-neutral-800 hover:border-neutral-700 rounded-xl cursor-pointer transition-all duration-200"
    >
      {/* Icon */}
      <div
        className={cn(
          "relative w-12 h-12 rounded-xl flex-shrink-0 overflow-hidden flex items-center justify-center",
          !iconUrl && `bg-gradient-to-br ${communityColor}`,
        )}
      >
        {iconUrl ? (
          <Image
            src={iconUrl}
            alt={name}
            className="w-full h-full object-cover"
            width={48}
            height={48}
          />
        ) : (
          <span className="text-sm font-bold text-white">
            {name.slice(0, 2).toUpperCase()}
          </span>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-white line-clamp-1">
            h/{name}
          </h3>
          {researchField && (
            <span className="text-[10px] text-neutral-500 bg-neutral-800 px-1.5 py-0.5 rounded-full">
              {researchField}
            </span>
          )}
        </div>
        <p className="text-xs text-neutral-400 line-clamp-1 mt-0.5">
          {displayName}
        </p>
        {description && (
          <p className="text-[11px] text-neutral-500 line-clamp-1 mt-1">
            {description}
          </p>
        )}

        {/* Member count */}
        <div className="flex items-center gap-1 mt-1 text-[10px] text-neutral-500">
          <Users className="w-3 h-3" />
          <span>{formatMemberCount(memberCount)} members</span>
        </div>
      </div>
    </div>
  );
}
