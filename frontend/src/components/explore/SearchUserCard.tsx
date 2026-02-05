"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

interface SearchUserCardProps {
  id: number;
  username: string;
  fullName?: string;
  bio?: string;
  profilePic?: string;
  affiliation?: string;
  researchInterests?: string;
  followersCount?: number;
}

const avatarColors = [
  "from-blue-500 to-indigo-600",
  "from-purple-500 to-violet-600",
  "from-pink-500 to-rose-600",
  "from-orange-500 to-amber-600",
  "from-emerald-500 to-teal-600",
  "from-cyan-500 to-blue-600",
];

function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash = hash & hash;
  }
  return avatarColors[Math.abs(hash) % avatarColors.length];
}

export function SearchUserCard({
  username,
  fullName,
  bio,
  profilePic,
  affiliation,
  followersCount = 0,
}: SearchUserCardProps) {
  const router = useRouter();
  const avatarColor = getAvatarColor(username);
  const initials = (fullName || username)
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      onClick={() => router.push(`/profile/${username}`)}
      className="group flex items-center gap-3 p-3 bg-neutral-900/50 hover:bg-neutral-800/70 border border-neutral-800 hover:border-neutral-700 rounded-xl cursor-pointer transition-all duration-200"
    >
      {/* Avatar */}
      <div
        className={cn(
          "relative w-12 h-12 rounded-full flex-shrink-0 overflow-hidden flex items-center justify-center",
          !profilePic && `bg-gradient-to-br ${avatarColor}`,
        )}
      >
        {profilePic ? (
          <Image
            src={profilePic}
            alt={username}
            className="w-full h-full object-cover"
            width={48}
            height={48}
          />
        ) : (
          <span className="text-sm font-bold text-white">{initials}</span>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-white line-clamp-1">
            {fullName || username}
          </h3>
        </div>
        <p className="text-xs text-neutral-400 line-clamp-1">@{username}</p>
        {bio && (
          <p className="text-[11px] text-neutral-500 line-clamp-1 mt-1">
            {bio}
          </p>
        )}

        {/* Meta */}
        <div className="flex items-center gap-3 mt-1 text-[10px] text-neutral-500">
          {affiliation && <span className="line-clamp-1">{affiliation}</span>}
          {followersCount > 0 && <span>{followersCount} followers</span>}
        </div>
      </div>
    </div>
  );
}
