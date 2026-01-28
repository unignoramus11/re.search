"use client";

import { useQuery } from "@tanstack/react-query";
import { User, GraduationCap, Link as LinkIcon, Github, Twitter, Linkedin, Globe, ArrowLeft, Share2 } from "lucide-react";
import { api } from "@/lib/api";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";

export default function PublicProfilePage() {
    const params = useParams();
    const router = useRouter();
    const username = params.username as string;

    const { data: user, isLoading, isError } = useQuery({
        queryKey: ["profile", username],
        queryFn: () => api.users.getProfileByUsername(username),
        retry: false,
    });

    const handleBack = () => {
        router.back();
    };

    const handleShare = () => {
        const url = window.location.href;
        navigator.clipboard.writeText(url);
        toast.success("Profile link copied to clipboard");
    };

    if (isLoading) return <div className="h-full bg-ig-black flex items-center justify-center text-white">Loading...</div>;

    if (isError || !user) {
        return (
            <div className="h-full bg-ig-black flex flex-col items-center justify-center text-white space-y-4">
                <p>User not found</p>
                <button
                    onClick={handleBack}
                    className="flex items-center gap-2 px-4 py-2 bg-ig-elevated rounded-md hover:bg-ig-elevated/80 transition-colors"
                >
                    <ArrowLeft className="w-4 h-4" />
                    Go Back
                </button>
            </div>
        );
    }

    return (
        <div className="min-h-full bg-ig-black text-white">
            {/* Header */}
            <div className="sticky top-0 z-10 bg-ig-black/95 backdrop-blur border-b border-ig-stroke px-4 py-3 shadow-sm">
                <div className="max-w-3xl mx-auto flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleBack}
                            className="p-1 hover:bg-ig-elevated rounded-full transition-colors"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </button>
                        <div>
                            <h1 className="text-xl font-bold text-white leading-none">{user.full_name || user.username}</h1>
                            <p className="text-sm text-ig-secondary mt-1 font-medium">@{user.username}</p>
                        </div>
                    </div>
                    <button
                        onClick={handleShare}
                        className="p-2 hover:bg-ig-elevated rounded-full transition-colors text-ig-secondary hover:text-white"
                        title="Share Profile"
                    >
                        <Share2 className="w-5 h-5" />
                    </button>
                </div>
            </div>

            {/* Profile Sections */}
            <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">

                {/* Bio & Stats */}
                <div className="border border-ig-stroke bg-ig-black rounded-xl p-5">
                    <div className="flex items-start justify-between">
                        <div className="flex-1">
                            <h2 className="text-lg font-bold text-white flex items-center gap-2 mb-2">
                                <User className="w-5 h-5 text-white" />
                                About
                            </h2>
                            <p className="text-white text-base whitespace-pre-wrap leading-relaxed">
                                {user.bio || <span className="text-ig-secondary/50 italic">No bio added</span>}
                            </p>
                        </div>
                    </div>
                </div>


                {/* Academic Information */}
                <div className="border border-ig-stroke bg-ig-black rounded-xl p-5">
                    <div className="flex items-center justify-between pb-4 border-b border-ig-stroke mb-4">
                        <h2 className="text-lg font-bold text-white flex items-center gap-2">
                            <GraduationCap className="w-5 h-5 text-white" />
                            Academic Information
                        </h2>
                    </div>

                    <div className="space-y-4">
                        <div>
                            <label className="block text-xs font-medium text-ig-secondary mb-1">Academic Title</label>
                            <p className="text-white text-base">{user.academic_title || <span className="text-ig-secondary/50 italic">Not set</span>}</p>
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-ig-secondary mb-1">Affiliation</label>
                            <p className="text-white text-base">{user.affiliation || <span className="text-ig-secondary/50 italic">Not set</span>}</p>
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-ig-secondary mb-1">ORCID iD</label>
                            <p className="text-white text-sm font-mono">{user.orcid_id || <span className="text-ig-secondary/50 italic">Not set</span>}</p>
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-ig-secondary mb-1">Google Scholar</label>
                            {user.google_scholar ? (
                                <a
                                    href={user.google_scholar}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-ig-blue hover:underline break-all block"
                                >
                                    {user.google_scholar}
                                </a>
                            ) : (
                                <span className="text-ig-secondary/50 italic">Not set</span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Social Links */}
                <div className="border border-ig-stroke bg-ig-black rounded-xl p-5">
                    <div className="flex items-center justify-between pb-4 border-b border-ig-stroke mb-4">
                        <h2 className="text-lg font-bold text-white flex items-center gap-2">
                            <LinkIcon className="w-5 h-5 text-white" />
                            Social Links
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-medium text-ig-secondary mb-1">LinkedIn</label>
                            {user.linkedin ? (
                                <a
                                    href={user.linkedin}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 text-ig-blue hover:text-white transition-colors text-sm break-all group"
                                >
                                    <Linkedin className="w-4 h-4 flex-shrink-0 group-hover:text-ig-blue" />
                                    <span className="truncate">{user.linkedin}</span>
                                </a>
                            ) : (
                                <div className="flex items-center gap-2 text-ig-secondary/50 italic">
                                    <Linkedin className="w-4 h-4 flex-shrink-0" />
                                    <span>Not set</span>
                                </div>
                            )}
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-ig-secondary mb-1">Twitter/X</label>
                            {user.twitter ? (
                                <a
                                    href={user.twitter.startsWith('http') ? user.twitter : `https://twitter.com/${user.twitter.replace('@', '')}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 text-ig-blue hover:text-white transition-colors text-sm break-all group"
                                >
                                    <Twitter className="w-4 h-4 flex-shrink-0 group-hover:text-ig-blue" />
                                    <span className="truncate">{user.twitter}</span>
                                </a>
                            ) : (
                                <div className="flex items-center gap-2 text-ig-secondary/50 italic">
                                    <Twitter className="w-4 h-4 flex-shrink-0" />
                                    <span>Not set</span>
                                </div>
                            )}
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-ig-secondary mb-1">GitHub</label>
                            {user.github ? (
                                <a
                                    href={user.github.startsWith('http') ? user.github : `https://github.com/${user.github}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 text-ig-blue hover:text-white transition-colors text-sm break-all group"
                                >
                                    <Github className="w-4 h-4 flex-shrink-0 group-hover:text-ig-blue" />
                                    <span className="truncate">{user.github}</span>
                                </a>
                            ) : (
                                <div className="flex items-center gap-2 text-ig-secondary/50 italic">
                                    <Github className="w-4 h-4 flex-shrink-0" />
                                    <span>Not set</span>
                                </div>
                            )}
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-ig-secondary mb-1">Personal Website</label>
                            {user.personal_website ? (
                                <a
                                    href={user.personal_website}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 text-ig-blue hover:text-white transition-colors text-sm break-all group"
                                >
                                    <Globe className="w-4 h-4 flex-shrink-0 group-hover:text-ig-blue" />
                                    <span className="truncate">{user.personal_website}</span>
                                </a>
                            ) : (
                                <div className="flex items-center gap-2 text-ig-secondary/50 italic">
                                    <Globe className="w-4 h-4 flex-shrink-0" />
                                    <span>Not set</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
