"use client";

import { useState } from "react";
import { X, Loader2 } from "lucide-react";
import { api, User } from "@/lib/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";

interface ProfileEditModalProps {
    user: User | null;
    isOpen: boolean;
    onClose: () => void;
}

export function ProfileEditModal({ user, isOpen, onClose }: ProfileEditModalProps) {
    const queryClient = useQueryClient();
    const [formData, setFormData] = useState({
        full_name: user?.full_name || "",
        bio: user?.bio || "",
        affiliation: user?.affiliation || "",
        academic_title: user?.academic_title || "",
        orcid_id: user?.orcid_id || "",
        google_scholar: user?.google_scholar || "",
        linkedin: user?.linkedin || "",
        twitter: user?.twitter || "",
        github: user?.github || "",
        personal_website: user?.personal_website || "",
    });

    const updateMutation = useMutation({
        mutationFn: (data: Partial<User>) => api.users.updateProfile(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["me"] });
            onClose();
        },
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        updateMutation.mutate(formData);
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
            <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-ig-elevated rounded-xl">
                {/* Header */}
                <div className="sticky top-0 bg-ig-elevated border-b border-ig-stroke flex items-center justify-between px-6 py-4">
                    <h2 className="text-xl font-bold text-white">Edit Profile</h2>
                    <button onClick={onClose} className="text-white/60 hover:text-white">
                        <X className="w-6 h-6" />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="p-6 space-y-6">
                    {/* Basic Info */}
                    <div className="space-y-4">
                        <h3 className="text-sm font-semibold text-white/80 uppercase tracking-wide">Basic Information</h3>

                        <div>
                            <label className="block text-sm font-medium text-white/60 mb-2">Full Name</label>
                            <input
                                type="text"
                                name="full_name"
                                value={formData.full_name}
                                onChange={handleChange}
                                className="w-full bg-ig-black border border-ig-stroke rounded-lg px-4 py-2.5 text-white placeholder-white/40 focus:outline-none focus:border-white/40"
                                placeholder="Your full name"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-white/60 mb-2">Bio</label>
                            <textarea
                                name="bio"
                                value={formData.bio}
                                onChange={handleChange}
                                rows={3}
                                className="w-full bg-ig-black border border-ig-stroke rounded-lg px-4 py-2.5 text-white placeholder-white/40 focus:outline-none focus:border-white/40 resize-none"
                                placeholder="Tell us about yourself..."
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-white/60 mb-2">Academic Title</label>
                            <input
                                type="text"
                                name="academic_title"
                                value={formData.academic_title}
                                onChange={handleChange}
                                className="w-full bg-ig-black border border-ig-stroke rounded-lg px-4 py-2.5 text-white placeholder-white/40 focus:outline-none focus:border-white/40"
                                placeholder="e.g., PhD Student, Professor, Researcher"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-white/60 mb-2">Affiliation</label>
                            <input
                                type="text"
                                name="affiliation"
                                value={formData.affiliation}
                                onChange={handleChange}
                                className="w-full bg-ig-black border border-ig-stroke rounded-lg px-4 py-2.5 text-white placeholder-white/40 focus:outline-none focus:border-white/40"
                                placeholder="Your university or institution"
                            />
                        </div>
                    </div>

                    {/* Academic Profiles */}
                    <div className="space-y-4">
                        <h3 className="text-sm font-semibold text-white/80 uppercase tracking-wide">Academic Profiles</h3>

                        <div>
                            <label className="block text-sm font-medium text-white/60 mb-2">ORCID iD</label>
                            <input
                                type="text"
                                name="orcid_id"
                                value={formData.orcid_id}
                                onChange={handleChange}
                                className="w-full bg-ig-black border border-ig-stroke rounded-lg px-4 py-2.5 text-white placeholder-white/40 focus:outline-none focus:border-white/40"
                                placeholder="0000-0000-0000-0000"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-white/60 mb-2">Google Scholar</label>
                            <input
                                type="url"
                                name="google_scholar"
                                value={formData.google_scholar}
                                onChange={handleChange}
                                className="w-full bg-ig-black border border-ig-stroke rounded-lg px-4 py-2.5 text-white placeholder-white/40 focus:outline-none focus:border-white/40"
                                placeholder="https://scholar.google.com/citations?user=..."
                            />
                        </div>
                    </div>

                    {/* Social Links */}
                    <div className="space-y-4">
                        <h3 className="text-sm font-semibold text-white/80 uppercase tracking-wide">Social Links</h3>

                        <div>
                            <label className="block text-sm font-medium text-white/60 mb-2">LinkedIn</label>
                            <input
                                type="url"
                                name="linkedin"
                                value={formData.linkedin}
                                onChange={handleChange}
                                className="w-full bg-ig-black border border-ig-stroke rounded-lg px-4 py-2.5 text-white placeholder-white/40 focus:outline-none focus:border-white/40"
                                placeholder="https://linkedin.com/in/..."
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-white/60 mb-2">Twitter/X</label>
                            <input
                                type="text"
                                name="twitter"
                                value={formData.twitter}
                                onChange={handleChange}
                                className="w-full bg-ig-black border border-ig-stroke rounded-lg px-4 py-2.5 text-white placeholder-white/40 focus:outline-none focus:border-white/40"
                                placeholder="@username or https://twitter.com/..."
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-white/60 mb-2">GitHub</label>
                            <input
                                type="text"
                                name="github"
                                value={formData.github}
                                onChange={handleChange}
                                className="w-full bg-ig-black border border-ig-stroke rounded-lg px-4 py-2.5 text-white placeholder-white/40 focus:outline-none focus:border-white/40"
                                placeholder="username or https://github.com/..."
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-white/60 mb-2">Personal Website</label>
                            <input
                                type="url"
                                name="personal_website"
                                value={formData.personal_website}
                                onChange={handleChange}
                                className="w-full bg-ig-black border border-ig-stroke rounded-lg px-4 py-2.5 text-white placeholder-white/40 focus:outline-none focus:border-white/40"
                                placeholder="https://yourwebsite.com"
                            />
                        </div>
                    </div>

                    {/* Submit Button */}
                    <div className="flex gap-3 pt-4">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 py-2.5 rounded-lg bg-ig-black border border-ig-stroke text-white font-medium hover:bg-white/5 transition-colors"
                            disabled={updateMutation.isPending}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="flex-1 py-2.5 rounded-lg bg-ig-blue text-white font-medium hover:bg-ig-blue/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                            disabled={updateMutation.isPending}
                        >
                            {updateMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                            {updateMutation.isPending ? "Saving..." : "Save Changes"}
                        </button>
                    </div>

                    {updateMutation.isError && (
                        <p className="text-red-500 text-sm text-center">Failed to update profile. Please try again.</p>
                    )}
                </form>
            </div>
        </div>
    );
}
