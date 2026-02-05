"use client";

import { ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { User } from "@/lib/api";
import Image from "next/image";

interface ProfileHeaderProps {
  user: User | null;
  postCount: number;
  onEditProfile?: () => void;
}

export function ProfileHeader({ user, postCount, onEditProfile }: ProfileHeaderProps) {
  if (!user) return null;

  // Parse research_interests if it's a JSON string
  let researchInterests: string[] = [];
  if (user.research_interests) {
    try {
      researchInterests = typeof user.research_interests === 'string'
        ? JSON.parse(user.research_interests)
        : user.research_interests;
    } catch {
      researchInterests = [];
    }
  }

  // Social links helper
  const socialLinks = [
    { name: "ORCID", url: user.orcid_id ? `https://orcid.org/${user.orcid_id}` : null, color: "text-green-400" },
    { name: "Scholar", url: user.google_scholar, color: "text-blue-400" },
    { name: "LinkedIn", url: user.linkedin, color: "text-blue-500" },
    { name: "Twitter", url: user.twitter, color: "text-sky-400" },
    { name: "GitHub", url: user.github, color: "text-purple-400" },
    { name: "Website", url: user.personal_website, color: "text-orange-400" },
  ].filter(link => link.url);

  return (
    <div className="px-5 pt-8 pb-4">
      {/* Top Row: Avatar & Stats */}
      <div className="flex items-center justify-between mb-6">
        {/* Avatar */}
        <div className="relative">

          <div className="w-20 h-20 rounded-full overflow-hidden border border-white/10 relative">
            <Image
              src={user.profile_pic || "https://github.com/shadcn.png"}
              alt="Profile"
              fill
              className="object-cover"
              unoptimized
            />
          </div>
          <button className="absolute bottom-0 right-0 bg-ig-blue text-white rounded-full p-1 border-2 border-black">
            <div className="w-3 h-3 flex items-center justify-center font-bold">+</div>
          </button>
        </div>

        {/* Stats */}
        <div className="flex flex-1 justify-around ml-4">
          <div className="flex flex-col items-center">
            <span className="font-bold text-white text-lg">{postCount}</span>
            <span className="text-sm text-white/80">Posts</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="font-bold text-white text-lg">{user.followers_count || 120}</span>
            <span className="text-sm text-white/80">Followers</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="font-bold text-white text-lg">{user.following_count || 85}</span>
            <span className="text-sm text-white/80">Following</span>
          </div>
        </div>
      </div>

      {/* Bio Section */}
      <div className="space-y-2 mb-6">
        <h2 className="font-bold text-white text-sm">{user.full_name || user.username}</h2>
        {user.academic_title && (
          <span className="text-xs text-ig-secondary block">{user.academic_title}{user.affiliation && ` @ ${user.affiliation}`}</span>
        )}
        {user.bio && (
          <p className="text-sm text-white whitespace-pre-wrap leading-tight">
            {user.bio}
          </p>
        )}
        {researchInterests.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {researchInterests.map((tag: string) => (
              <span key={tag} className="text-xs text-ig-blue">#{tag.replace(/\s+/g, '')}</span>
            ))}
          </div>
        )}

        {/* Social Links */}
        {socialLinks.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3 pt-2 border-t border-ig-stroke">
            {socialLinks.map((link) => (
              <a
                key={link.name}
                href={link.url!}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-md bg-white/5 hover:bg-white/10 transition-colors border border-ig-stroke",
                  link.color
                )}
              >
                {link.name}
                <ExternalLink className="w-3 h-3" />
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex gap-2">
        <button
          onClick={onEditProfile}
          className="flex-1 bg-ig-elevated hover:bg-white/10 text-white text-sm font-semibold py-1.5 rounded-lg transition-colors border border-ig-stroke"
        >
          Edit Profile
        </button>
        <button className="flex-1 bg-ig-elevated hover:bg-white/10 text-white text-sm font-semibold py-1.5 rounded-lg transition-colors border border-ig-stroke">
          Share Profile
        </button>
      </div>
    </div>
  );
}
