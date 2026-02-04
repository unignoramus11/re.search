"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
    User, GraduationCap, Link as LinkIcon, Github, Twitter, Linkedin, Globe, 
    ArrowLeft, Share2, LogOut, Shield, Edit2, Mail, Check, X, Loader2 
} from "lucide-react";
import { api } from "@/lib/api";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { useState, useEffect } from "react";

type EditSection = "basic" | "academic" | "social" | null;

export default function ProfilePage() {
    const params = useParams();
    const router = useRouter();
    const queryClient = useQueryClient();
    const username = params.username as string;

    // Fetch the profile of the user we are viewing
    const { data: user, isLoading, isError } = useQuery({
        queryKey: ["profile", username],
        queryFn: () => api.users.getProfileByUsername(username),
        retry: false,
    });

    // Fetch current user to check if it's "me"
    const { data: currentUser } = useQuery({
        queryKey: ["me"],
        queryFn: () => api.users.getProfile(),
        retry: false,
    });

    const isOwnProfile = currentUser?.username === username;
    const canEdit = isOwnProfile;

    // Editing State
    const [editingSection, setEditingSection] = useState<EditSection>(null);
    const [formData, setFormData] = useState({
        full_name: "",
        email: "",
        bio: "",
        affiliation: "",
        academic_title: "",
        orcid_id: "",
        google_scholar: "",
        linkedin: "",
        twitter: "",
        github: "",
        personal_website: "",
    });

    // Update form when user data loads (only affects form initial state)
    useEffect(() => {
        if (user && isOwnProfile) {
            setFormData({
                full_name: user.full_name || "",
                email: user.email || "",
                bio: user.bio || "",
                affiliation: user.affiliation || "",
                academic_title: user.academic_title || "",
                orcid_id: user.orcid_id || "",
                google_scholar: user.google_scholar || "",
                linkedin: user.linkedin || "",
                twitter: user.twitter || "",
                github: user.github || "",
                personal_website: user.personal_website || "",
            });
        }
    }, [user, isOwnProfile]);

    const updateMutation = useMutation({
        mutationFn: (data: any) => api.users.updateProfile(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["profile", username] }); // Refresh viewed profile
            queryClient.invalidateQueries({ queryKey: ["me"] }); // Refresh me data just in case
            setEditingSection(null);
            toast.success("Profile updated successfully");
        },
        onError: () => {
            toast.error("Failed to update profile");
        }
    });

    const handleSaveSection = () => {
        updateMutation.mutate(formData);
    };

    const handleCancelEdit = () => {
        // Reset form data to user data
        if (user) {
            setFormData({
                full_name: user.full_name || "",
                email: user.email || "",
                bio: user.bio || "",
                affiliation: user.affiliation || "",
                academic_title: user.academic_title || "",
                orcid_id: user.orcid_id || "",
                google_scholar: user.google_scholar || "",
                linkedin: user.linkedin || "",
                twitter: user.twitter || "",
                github: user.github || "",
                personal_website: user.personal_website || "",
            });
        }
        setEditingSection(null);
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleBack = () => {
        router.back();
    };

    const handleShare = async () => {
        // Get base path from current URL (e.g., /Re.Search from /Re.Search/profile)
        const pathMatch = window.location.pathname.match(/^(\/[^/]+)/);
        const basePath = pathMatch ? pathMatch[1] : "";
        const shareUrl = `${window.location.origin}${basePath}/profile/${username}`;

        // Helper function to copy using legacy method
        const copyToClipboardLegacy = (text: string): boolean => {
            const textArea = document.createElement("textarea");
            textArea.value = text;
            textArea.style.position = "fixed";
            textArea.style.left = "-9999px";
            textArea.style.top = "-9999px";
            document.body.appendChild(textArea);
            textArea.focus();
            textArea.select();
            try {
                const success = document.execCommand("copy");
                document.body.removeChild(textArea);
                return success;
            } catch (err) {
                document.body.removeChild(textArea);
                return false;
            }
        };

        // Try Web Share API first (requires HTTPS)
        if (navigator.share) {
            try {
                await navigator.share({ url: shareUrl });
                return;
            } catch (err: any) {
                if (err?.name === "AbortError") return;
            }
        }

        // Try modern clipboard API
        try {
            await navigator.clipboard.writeText(shareUrl);
            toast.success("Link copied to clipboard");
            return;
        } catch (err) {
            // Fall through to legacy method
        }

        // Legacy clipboard method
        if (copyToClipboardLegacy(shareUrl)) {
            toast.success("Link copied to clipboard");
        }
    };

    const handleLogout = () => {
        localStorage.removeItem("token");
        router.push("/auth");
    };

    if (isLoading) return <div className="h-full bg-ig-black flex items-center justify-center text-white"><Loader2 className="w-8 h-8 animate-spin" /></div>;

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
                    <div className="flex items-center gap-2">
                        <button
                            onClick={handleShare}
                            className="p-2 hover:bg-ig-elevated rounded-full transition-colors text-ig-secondary hover:text-white"
                            title="Share Profile"
                        >
                            <Share2 className="w-5 h-5" />
                        </button>

                        {isOwnProfile && (
                            <button
                                onClick={handleLogout}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-red-500 hover:bg-ig-elevated transition-all duration-200 text-sm font-semibold ml-2"
                            >
                                <LogOut className="w-4 h-4" />
                                <span className="hidden sm:inline">Logout</span>
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Profile Sections */}
            <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">

                {/* Admin access button (Only for current user if they are admin) */}
                {isOwnProfile && (currentUser?.role === "super_admin" || currentUser?.role === "admin") && (
                    <div className="max-w-3xl mx-auto">
                        <button
                            onClick={() => router.push("/admin")}
                            className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-white bg-blue-600 hover:bg-blue-700 transition-all duration-200 text-lg font-semibold border-2"
                        >
                            <Shield className="w-7 h-6" />
                            <span>Access Admin Dashboard</span>
                        </button>
                    </div>
                )}

                {/* Bio & Basic Info */}
                <div className="border border-ig-stroke bg-ig-black rounded-xl p-5">
                    <div className="flex items-center justify-between pb-4 border-b border-ig-stroke mb-4">
                        <h2 className="text-lg font-bold text-white flex items-center gap-2">
                            <User className="w-5 h-5 text-white" />
                            About & Basic Info
                        </h2>
                        {canEdit && editingSection !== "basic" && (
                            <button
                                onClick={() => setEditingSection("basic")}
                                className="flex items-center gap-1.5 text-ig-blue hover:text-white transition-colors text-sm font-semibold"
                            >
                                <Edit2 className="w-4 h-4" />
                                Edit
                            </button>
                        )}
                    </div>

                    {editingSection === "basic" ? (
                        <>
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-semibold text-ig-secondary mb-1.5">Full Name</label>
                                    <input
                                        type="text"
                                        name="full_name"
                                        value={formData.full_name}
                                        onChange={handleChange}
                                        className="w-full bg-ig-elevated border border-ig-stroke rounded-md px-4 py-2 text-white placeholder-ig-secondary focus:outline-none focus:border-ig-secondary transition-colors"
                                        placeholder="Your full name"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-ig-secondary mb-1.5">Email</label>
                                    <input
                                        type="email"
                                        name="email"
                                        value={formData.email}
                                        disabled
                                        className="w-full bg-ig-elevated/50 border border-ig-stroke rounded-md px-4 py-2 text-ig-secondary cursor-not-allowed"
                                    />
                                    <p className="text-xs text-ig-secondary mt-1 flex items-center gap-1 opacity-70">
                                        <Mail className="w-3 h-3" />
                                        Email cannot be changed
                                    </p>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-ig-secondary mb-1.5">Bio</label>
                                    <textarea
                                        name="bio"
                                        value={formData.bio}
                                        onChange={handleChange}
                                        rows={3}
                                        className="w-full bg-ig-elevated border border-ig-stroke rounded-md px-4 py-2 text-white placeholder-ig-secondary focus:outline-none focus:border-ig-secondary transition-colors resize-none"
                                        placeholder="Tell us about yourself..."
                                    />
                                </div>
                            </div>

                            <div className="flex gap-3 pt-4">
                                <button
                                    onClick={handleSaveSection}
                                    disabled={updateMutation.isPending}
                                    className="flex-1 py-2 rounded-md bg-ig-blue text-white font-semibold text-sm hover:bg-ig-blue/90 transition-colors disabled:opacity-70 flex items-center justify-center gap-2"
                                >
                                    {updateMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                                    {updateMutation.isPending ? "Saving..." : "Save Changes"}
                                </button>
                                <button
                                    onClick={handleCancelEdit}
                                    disabled={updateMutation.isPending}
                                    className="px-4 py-2 rounded-md bg-transparent border border-ig-stroke text-white hover:bg-ig-elevated transition-colors text-sm font-semibold flex items-center justify-center gap-2"
                                >
                                    <X className="w-4 h-4" />
                                    Cancel
                                </button>
                            </div>
                        </>
                    ) : (
                        <div className="space-y-4">
                             <div>
                                <h3 className="text-xs font-medium text-ig-secondary mb-1">Full Name</h3>
                                <p className="text-white text-base">{user.full_name || <span className="text-ig-secondary/50 italic">Not set</span>}</p>
                            </div>
                            <div className="block">
                                <h3 className="text-xs font-medium text-ig-secondary mb-1">Bio</h3>
                                <p className="text-white text-base whitespace-pre-wrap leading-relaxed">
                                    {user.bio || <span className="text-ig-secondary/50 italic">No bio added</span>}
                                </p>
                            </div>
                        </div>
                    )}
                </div>


                {/* Academic Information */}
                <div className="border border-ig-stroke bg-ig-black rounded-xl p-5">
                    <div className="flex items-center justify-between pb-4 border-b border-ig-stroke mb-4">
                        <h2 className="text-lg font-bold text-white flex items-center gap-2">
                            <GraduationCap className="w-5 h-5 text-white" />
                            Academic Information
                        </h2>
                        {canEdit && editingSection !== "academic" && (
                            <button
                                onClick={() => setEditingSection("academic")}
                                className="flex items-center gap-1.5 text-ig-blue hover:text-white transition-colors text-sm font-semibold"
                            >
                                <Edit2 className="w-4 h-4" />
                                Edit
                            </button>
                        )}
                    </div>

                    {editingSection === "academic" ? (
                        <>
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-semibold text-ig-secondary mb-1.5">Academic Title</label>
                                    <input
                                        type="text"
                                        name="academic_title"
                                        value={formData.academic_title}
                                        onChange={handleChange}
                                        className="w-full bg-ig-elevated border border-ig-stroke rounded-md px-4 py-2 text-white placeholder-ig-secondary focus:outline-none focus:border-ig-secondary transition-colors"
                                        placeholder="e.g., PhD Student, Professor, Researcher"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-ig-secondary mb-1.5">Affiliation</label>
                                    <input
                                        type="text"
                                        name="affiliation"
                                        value={formData.affiliation}
                                        onChange={handleChange}
                                        className="w-full bg-ig-elevated border border-ig-stroke rounded-md px-4 py-2 text-white placeholder-ig-secondary focus:outline-none focus:border-ig-secondary transition-colors"
                                        placeholder="Your university or institution"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-ig-secondary mb-1.5">ORCID iD</label>
                                    <input
                                        type="text"
                                        name="orcid_id"
                                        value={formData.orcid_id}
                                        onChange={handleChange}
                                        className="w-full bg-ig-elevated border border-ig-stroke rounded-md px-4 py-2 text-white placeholder-ig-secondary focus:outline-none focus:border-ig-secondary transition-colors font-mono"
                                        placeholder="0000-0000-0000-0000"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-ig-secondary mb-1.5">Google Scholar</label>
                                    <input
                                        type="url"
                                        name="google_scholar"
                                        value={formData.google_scholar}
                                        onChange={handleChange}
                                        className="w-full bg-ig-elevated border border-ig-stroke rounded-md px-4 py-2 text-white placeholder-ig-secondary focus:outline-none focus:border-ig-secondary transition-colors"
                                        placeholder="https://scholar.google.com/citations?user=..."
                                    />
                                </div>
                            </div>

                            <div className="flex gap-3 pt-4">
                                <button
                                    onClick={handleSaveSection}
                                    disabled={updateMutation.isPending}
                                    className="flex-1 py-2 rounded-md bg-ig-blue text-white font-semibold text-sm hover:bg-ig-blue/90 transition-colors disabled:opacity-70 flex items-center justify-center gap-2"
                                >
                                    {updateMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                                    {updateMutation.isPending ? "Saving..." : "Save Changes"}
                                </button>
                                <button
                                    onClick={handleCancelEdit}
                                    disabled={updateMutation.isPending}
                                    className="px-4 py-2 rounded-md bg-transparent border border-ig-stroke text-white hover:bg-ig-elevated transition-colors text-sm font-semibold flex items-center justify-center gap-2"
                                >
                                    <X className="w-4 h-4" />
                                    Cancel
                                </button>
                            </div>
                        </>
                    ) : (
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
                    )}
                </div>

                {/* Social Links */}
                <div className="border border-ig-stroke bg-ig-black rounded-xl p-5">
                    <div className="flex items-center justify-between pb-4 border-b border-ig-stroke mb-4">
                        <h2 className="text-lg font-bold text-white flex items-center gap-2">
                            <LinkIcon className="w-5 h-5 text-white" />
                            Social Links
                        </h2>
                        {canEdit && editingSection !== "social" && (
                            <button
                                onClick={() => setEditingSection("social")}
                                className="flex items-center gap-1.5 text-ig-blue hover:text-white transition-colors text-sm font-semibold"
                            >
                                <Edit2 className="w-4 h-4" />
                                Edit
                            </button>
                        )}
                    </div>

                    {editingSection === "social" ? (
                        <>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-ig-secondary mb-1.5">LinkedIn</label>
                                    <input
                                        type="url"
                                        name="linkedin"
                                        value={formData.linkedin}
                                        onChange={handleChange}
                                        className="w-full bg-ig-elevated border border-ig-stroke rounded-md px-4 py-2 text-white placeholder-ig-secondary focus:outline-none focus:border-ig-secondary transition-colors"
                                        placeholder="https://linkedin.com/in/..."
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-ig-secondary mb-1.5">Twitter/X</label>
                                    <input
                                        type="text"
                                        name="twitter"
                                        value={formData.twitter}
                                        onChange={handleChange}
                                        className="w-full bg-ig-elevated border border-ig-stroke rounded-md px-4 py-2 text-white placeholder-ig-secondary focus:outline-none focus:border-ig-secondary transition-colors"
                                        placeholder="@username or https://twitter.com/..."
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-ig-secondary mb-1.5">GitHub</label>
                                    <input
                                        type="text"
                                        name="github"
                                        value={formData.github}
                                        onChange={handleChange}
                                        className="w-full bg-ig-elevated border border-ig-stroke rounded-md px-4 py-2 text-white placeholder-ig-secondary focus:outline-none focus:border-ig-secondary transition-colors"
                                        placeholder="username or https://github.com/..."
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-ig-secondary mb-1.5">Personal Website</label>
                                    <input
                                        type="url"
                                        name="personal_website"
                                        value={formData.personal_website}
                                        onChange={handleChange}
                                        className="w-full bg-ig-elevated border border-ig-stroke rounded-md px-4 py-2 text-white placeholder-ig-secondary focus:outline-none focus:border-ig-secondary transition-colors"
                                        placeholder="https://yourwebsite.com"
                                    />
                                </div>
                            </div>

                            <div className="flex gap-3 pt-4">
                                <button
                                    onClick={handleSaveSection}
                                    disabled={updateMutation.isPending}
                                    className="flex-1 py-2 rounded-md bg-ig-blue text-white font-semibold text-sm hover:bg-ig-blue/90 transition-colors disabled:opacity-70 flex items-center justify-center gap-2"
                                >
                                    {updateMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                                    {updateMutation.isPending ? "Saving..." : "Save Changes"}
                                </button>
                                <button
                                    onClick={handleCancelEdit}
                                    disabled={updateMutation.isPending}
                                    className="px-4 py-2 rounded-md bg-transparent border border-ig-stroke text-white hover:bg-ig-elevated transition-colors text-sm font-semibold flex items-center justify-center gap-2"
                                >
                                    <X className="w-4 h-4" />
                                    Cancel
                                </button>
                            </div>

                            {updateMutation.isError && (
                                <div className="mt-3 text-red-500 text-sm">
                                    Failed to update. Please try again.
                                </div>
                            )}
                        </>
                    ) : (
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
                    )}
                </div>
            </div>
        </div>
    );
}

