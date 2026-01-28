"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Save, Trash2, AlertCircle, FileText, Users, BarChart3, LayoutDashboard, MessageSquare } from "lucide-react";
import { api } from "@/lib/api";

interface Paper {
    id: number;
    uuid: string;
    arxiv_id: string;
    title: string;
    abstract: string;
    authors: string;
    lab_id: number | null;
    lab_code: string | null;
    lab_name: string | null;
}

interface Lab {
    id: number;
    code: string;
    name: string;
    description: string | null;
}

interface Stats {
    total_papers: number;
    total_users: number;
    total_posts: number;
    total_reels: number;
    total_podcasts: number;
}

interface User {
    id: number;
    username: string;
    email: string;
    role: string;
    full_name: string | null;
    created_at: string;
}

export default function AdminPage() {
    const queryClient = useQueryClient();
    const [activeTab, setActiveTab] = useState<"papers" | "users" | "podcasts" | "communities" | "analytics">("papers");

    // Paper Management State
    const [selectedPaperId, setSelectedPaperId] = useState<number | null>(null);
    const [selectedLabId, setSelectedLabId] = useState<number | null>(null);
    const [arxivId, setArxivId] = useState("");
    const [newPaperLabCode, setNewPaperLabCode] = useState("EXT");
    const [showAddPaper, setShowAddPaper] = useState(false);

    // User Management State
    const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
    const [selectedRole, setSelectedRole] = useState<string>("");

    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    // Fetch stats
    const { data: stats, isLoading: statsLoading } = useQuery<Stats>({
        queryKey: ["admin-stats"],
        queryFn: () => api.admin.getStats(),
    });

    // Fetch papers
    const { data: papers, isLoading: papersLoading } = useQuery<Paper[]>({
        queryKey: ["admin-papers"],
        queryFn: () => api.admin.getPapers(),
        enabled: activeTab === "papers",
    });

    // Fetch labs
    const { data: labs, isLoading: labsLoading } = useQuery<Lab[]>({
        queryKey: ["admin-labs"],
        queryFn: () => api.admin.getLabs(),
        // Always needed for paper adding/editing
    });

    // Fetch users (only when in users tab)
    const { data: users, isLoading: usersLoading } = useQuery<User[]>({
        queryKey: ["admin-users"],
        queryFn: () => api.admin.getUsers(),
        enabled: activeTab === "users",
    });

    // Update paper lab mutation
    const updatePaperLabMutation = useMutation({
        mutationFn: ({ paperId, labId }: { paperId: number; labId: number }) =>
            api.admin.updatePaperLab(paperId, labId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["admin-papers"] });
            setSuccess("Paper lab updated successfully!");
            setError(null);
            setSelectedPaperId(null);
            setSelectedLabId(null);
            setTimeout(() => setSuccess(null), 3000);
        },
        onError: (error: any) => {
            setError(error.message || "Failed to update paper lab");
            setSuccess(null);
        },
    });

    // Add paper by arXiv ID mutation
    const addPaperMutation = useMutation({
        mutationFn: ({ arxivId, labCode }: { arxivId: string; labCode: string }) =>
            api.admin.addPaperByArxiv(arxivId, labCode),
        onSuccess: (data) => {
            queryClient.invalidateQueries({ queryKey: ["admin-papers"] });
            queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
            setSuccess(`Paper added successfully!`);
            setError(null);
            setArxivId("");
            setShowAddPaper(false);
            setTimeout(() => setSuccess(null), 3000);
        },
        onError: (error: any) => {
            setError(error.message || "Failed to add paper");
            setSuccess(null);
        },
    });

    // Delete paper mutation
    const deletePaperMutation = useMutation({
        mutationFn: (paperId: number) => api.admin.deletePaper(paperId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["admin-papers"] });
            queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
            setSuccess("Paper deleted successfully!");
            setError(null);
            setTimeout(() => setSuccess(null), 3000);
        },
        onError: (error: any) => {
            setError(error.message || "Failed to delete paper");
            setSuccess(null);
        },
    });

    // Update user role mutation
    const updateUserRoleMutation = useMutation({
        mutationFn: ({ userId, role }: { userId: number; role: string }) =>
            api.admin.updateUserRole(userId, role),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["admin-users"] });
            setSuccess("User role updated successfully!");
            setError(null);
            setSelectedUserId(null);
            setSelectedRole("");
            setTimeout(() => setSuccess(null), 3000);
        },
        onError: (error: any) => {
            setError(error.message || "Failed to update user role");
            setSuccess(null);
        },
    });

    const handleUpdatePaperLab = () => {
        if (selectedPaperId && selectedLabId) {
            updatePaperLabMutation.mutate({
                paperId: selectedPaperId,
                labId: selectedLabId,
            });
        }
    };

    const handleAddPaper = (e: React.FormEvent) => {
        e.preventDefault();
        if (arxivId.trim()) {
            addPaperMutation.mutate({
                arxivId: arxivId.trim(),
                labCode: newPaperLabCode,
            });
        }
    };

    const handleDeletePaper = (paperId: number, title: string) => {
        if (confirm(`Are you sure you want to delete "${title}"? This will also delete all associated posts, reels, and podcasts.`)) {
            deletePaperMutation.mutate(paperId);
        }
    };

    const handleUpdateUserRole = (userId: number) => {
        if (userId && selectedRole) {
            updateUserRoleMutation.mutate({
                userId,
                role: selectedRole,
            });
        }
    };

    // Podcast Management State
    const [showGeneratePodcast, setShowGeneratePodcast] = useState(false);
    const [podcastArxivId, setPodcastArxivId] = useState("");

    // Community Management State
    const [showCreateCommunity, setShowCreateCommunity] = useState(false);
    const [communityName, setCommunityName] = useState("");
    const [communityDisplayName, setCommunityDisplayName] = useState("");
    const [communityDescription, setCommunityDescription] = useState("");
    const [communityResearchField, setCommunityResearchField] = useState("");
    
    // Fetch podcasts
    const { data: podcasts, isLoading: podcastsLoading } = useQuery<any[]>({
        queryKey: ["admin-podcasts"],
        queryFn: () => api.podcasts.getAll(),
        enabled: activeTab === "podcasts",
    });

    // Fetch communities
    const { data: communities, isLoading: communitiesLoading } = useQuery<any[]>({
        queryKey: ["admin-communities"],
        queryFn: () => api.communities.getAll(),
        enabled: activeTab === "communities",
    });

    // Generate podcast mutation
    const generatePodcastMutation = useMutation({
        mutationFn: (arxivId: string) => api.podcasts.generate(arxivId),
        onSuccess: (data: any) => {
            setSuccess(data.message || "Podcast generation started. You will be notified when complete.");
            setError(null);
            setPodcastArxivId("");
            setShowGeneratePodcast(false);
            setTimeout(() => setSuccess(null), 5000);
        },
        onError: (error: any) => {
            setError(error.message || "Failed to start generation");
            setSuccess(null);
        },
    });

    // Delete podcast mutation
    const deletePodcastMutation = useMutation({
        mutationFn: (podcastId: number) => api.podcasts.delete(podcastId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["admin-podcasts"] });
            queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
            setSuccess("Podcast deleted successfully!");
            setError(null);
            setTimeout(() => setSuccess(null), 3000);
        },
        onError: (error: any) => {
            setError(error.message || "Failed to delete podcast");
            setSuccess(null);
        },
    });

    const handleGeneratePodcast = (e: React.FormEvent) => {
        e.preventDefault();
        if (podcastArxivId.trim()) {
            generatePodcastMutation.mutate(podcastArxivId.trim());
        }
    };

    const handleDeletePodcast = (podcastId: number, title: string) => {
        if (confirm(`Are you sure you want to delete podcast "${title}"?`)) {
            deletePodcastMutation.mutate(podcastId);
        }
    };

    // Create community mutation
    const createCommunityMutation = useMutation({
        mutationFn: (data: { name: string; display_name: string; description: string; research_field?: string }) =>
            api.communities.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["admin-communities"] });
            queryClient.invalidateQueries({ queryKey: ["communities"] });
            setSuccess("Community created successfully!");
            setError(null);
            setCommunityName("");
            setCommunityDisplayName("");
            setCommunityDescription("");
            setCommunityResearchField("");
            setShowCreateCommunity(false);
            setTimeout(() => setSuccess(null), 3000);
        },
        onError: (error: any) => {
            setError(error.message || "Failed to create community");
            setSuccess(null);
        },
    });

    // Delete community mutation
    const deleteCommunityMutation = useMutation({
        mutationFn: (id: number) => api.communities.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["admin-communities"] });
            queryClient.invalidateQueries({ queryKey: ["communities"] });
            setSuccess("Community deleted successfully!");
            setError(null);
            setTimeout(() => setSuccess(null), 3000);
        },
        onError: (error: any) => {
            setError(error.message || "Failed to delete community");
            setSuccess(null);
        },
    });

    const handleDeleteCommunity = (id: number, name: string) => {
        if (window.confirm(`Are you sure you want to delete the community "${name}"? This will also delete all discussions and replies in this community.`)) {
            deleteCommunityMutation.mutate(id);
        }
    };

    const handleCreateCommunity = (e: React.FormEvent) => {
        e.preventDefault();
        if (communityName.trim() && communityDisplayName.trim() && communityDescription.trim()) {
            createCommunityMutation.mutate({
                name: communityName.trim().toLowerCase().replace(/\s+/g, '_'),
                display_name: communityDisplayName.trim(),
                description: communityDescription.trim(),
                research_field: communityResearchField.trim() || undefined,
            });
        }
    };

    // Analytics State
    const [selectedAnalyticsUserId, setSelectedAnalyticsUserId] = useState<number | null>(null);

    // Fetch analytics data
    const { data: systemStats, isLoading: systemStatsLoading, error: systemStatsError } = useQuery({
        queryKey: ["analytics-system"],
        queryFn: async () => {
            console.log("Fetching system stats");
            const result = await api.analytics.getSystemStats();
            console.log("System stats result:", result);
            return result;
        },
        enabled: activeTab === "analytics",
        retry: 1,
    });

    const { data: categoryLeaderboard, isLoading: leaderboardLoading, error: leaderboardError } = useQuery({
        queryKey: ["analytics-leaderboard"],
        queryFn: async () => {
            console.log("Fetching leaderboard");
            const result = await api.analytics.getCategoryLeaderboard(10);
            console.log("Leaderboard result:", result);
            return result;
        },
        enabled: activeTab === "analytics",
        retry: 1,
    });

    const { data: topUsers, isLoading: topUsersLoading, error: topUsersError } = useQuery({
        queryKey: ["analytics-top-users"],
        queryFn: async () => {
            console.log("Fetching top users");
            const result = await api.analytics.getTopUsers(10);
            console.log("Top users result:", result);
            return result;
        },
        enabled: activeTab === "analytics",
        retry: 1,
    });

    const { data: recentActivity, isLoading: recentActivityLoading, error: recentActivityError } = useQuery({
        queryKey: ["analytics-recent-activity"],
        queryFn: async () => {
            console.log("Fetching recent activity");
            const result = await api.analytics.getRecentActivity(24, 20);
            console.log("Recent activity result:", result);
            return result;
        },
        enabled: activeTab === "analytics",
        retry: 1,
    });

    const { data: userStats, isLoading: userStatsLoading, error: userStatsError } = useQuery({
        queryKey: ["analytics-user-stats", selectedAnalyticsUserId],
        queryFn: async () => {
            if (!selectedAnalyticsUserId) return null;
            console.log("Fetching user stats for:", selectedAnalyticsUserId);
            const result = await api.analytics.getUserStats(selectedAnalyticsUserId);
            console.log("User stats result:", result);
            return result;
        },
        enabled: selectedAnalyticsUserId !== null,
        retry: 1,
    });

    const isLoading = labsLoading || (activeTab === "papers" && papersLoading) || (activeTab === "users" && usersLoading) || (activeTab === "podcasts" && podcastsLoading) || (activeTab === "communities" && communitiesLoading);

    return (
        <div className="min-h-screen bg-black text-white">
            {/* Header */}
            <div className="sticky top-0 z-10 bg-black border-b border-gray-800">
                <div className="px-4 py-4">
                    <h1 className="text-2xl font-bold">Admin Dashboard</h1>
                    <p className="text-sm text-gray-400 mt-1">Manage platform content and users</p>
                </div>
            </div>

            {/* Overall Statistics */}
            <div className="p-4">
                <div className="flex items-center gap-2 mb-3">
                    <BarChart3 className="w-5 h-5 text-gray-400" />
                    <h2 className="text-lg font-semibold">Overall Statistics</h2>
                </div>
                {statsLoading ? (
                    <div className="grid grid-cols-2 gap-3 animate-pulse">
                        {[1, 2, 3, 4].map(i => (
                            <div key={i} className="bg-gray-900 rounded-lg p-4 h-24"></div>
                        ))}
                    </div>
                ) : stats ? (
                    <div className="grid grid-cols-2 gap-3">
                        <div className="bg-gray-900 rounded-lg p-4">
                            <p className="text-gray-400 text-sm">Papers</p>
                            <p className="text-2xl font-bold">{stats.total_papers}</p>
                        </div>
                        <div className="bg-gray-900 rounded-lg p-4">
                            <p className="text-gray-400 text-sm">Users</p>
                            <p className="text-2xl font-bold">{stats.total_users}</p>
                        </div>
                        <div className="bg-gray-900 rounded-lg p-4">
                            <p className="text-gray-400 text-sm">Posts</p>
                            <p className="text-2xl font-bold">{stats.total_posts}</p>
                        </div>
                        <div className="bg-gray-900 rounded-lg p-4">
                            <p className="text-gray-400 text-sm">Reels</p>
                            <p className="text-2xl font-bold">{stats.total_reels}</p>
                        </div>
                        <div className="bg-gray-900 rounded-lg p-4">
                            <p className="text-gray-400 text-sm">Podcasts</p>
                            <p className="text-2xl font-bold">{stats.total_podcasts}</p>
                        </div>
                    </div>
                ) : null}
            </div>

            {/* Tabs */}
            <div className="sticky top-[89px] z-10 bg-black border-y border-gray-800">
                <div className="flex px-4 overflow-x-auto">
                    <button
                        onClick={() => setActiveTab("papers")}
                        className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors flex-shrink-0 ${activeTab === "papers"
                                ? "border-blue-500 text-blue-500"
                                : "border-transparent text-gray-400 hover:text-gray-300"
                            }`}
                    >
                        <FileText className="w-4 h-4" />
                        Papers
                    </button>
                    <button
                        onClick={() => setActiveTab("users")}
                        className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors flex-shrink-0 ${activeTab === "users"
                                ? "border-blue-500 text-blue-500"
                                : "border-transparent text-gray-400 hover:text-gray-300"
                            }`}
                    >
                        <Users className="w-4 h-4" />
                        Users
                    </button>
                    <button
                        onClick={() => setActiveTab("podcasts")}
                        className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors flex-shrink-0 ${activeTab === "podcasts"
                                ? "border-blue-500 text-blue-500"
                                : "border-transparent text-gray-400 hover:text-gray-300"
                            }`}
                    >
                        <LayoutDashboard className="w-4 h-4" />
                        Podcasts
                    </button>
                    <button
                        onClick={() => setActiveTab("communities")}
                        className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors flex-shrink-0 ${activeTab === "communities"
                                ? "border-blue-500 text-blue-500"
                                : "border-transparent text-gray-400 hover:text-gray-300"
                            }`}
                    >
                        <MessageSquare className="w-4 h-4" />
                        Communities
                    </button>
                    <button
                        onClick={() => setActiveTab("analytics")}
                        className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors flex-shrink-0 ${activeTab === "analytics"
                                ? "border-blue-500 text-blue-500"
                                : "border-transparent text-gray-400 hover:text-gray-300"
                            }`}
                    >
                        <BarChart3 className="w-4 h-4" />
                        Analytics
                    </button>
                </div>
            </div>

            {/* Alerts */}
            {error && (
                <div className="mx-4 mt-4 p-4 bg-red-900/20 border border-red-500 rounded-lg flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-red-200">{error}</p>
                </div>
            )}
            {success && (
                <div className="mx-4 mt-4 p-4 bg-green-900/20 border border-green-500 rounded-lg flex items-start gap-3">
                    <div className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5">✓</div>
                    <p className="text-sm text-green-200">{success}</p>
                </div>
            )}

            {isLoading ? (
                <div className="flex flex-col items-center justify-center py-20">
                    <Loader2 className="w-8 h-8 animate-spin mb-4 text-blue-500" />
                    <p className="text-sm text-gray-400">Loading...</p>
                </div>
            ) : (
                <>
                    {/* Papers Tab Content */}
                    {activeTab === "papers" && (
                        <div className="space-y-4">
                            {/* Add Paper Section */}
                            <div className="p-4 border-b border-gray-800">
                                <div className="flex items-center justify-between mb-3">
                                    <h2 className="text-lg font-semibold">Add Paper</h2>
                                    <button
                                        onClick={() => setShowAddPaper(!showAddPaper)}
                                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium transition-colors"
                                    >
                                        <Plus className="w-4 h-4" />
                                        Add from arXiv
                                    </button>
                                </div>

                                {showAddPaper && (
                                    <form onSubmit={handleAddPaper} className="bg-gray-900 rounded-lg p-4 space-y-3">
                                        <div>
                                            <label className="block text-sm font-medium mb-2">
                                                arXiv ID (e.g., 2301.12345)
                                            </label>
                                            <input
                                                type="text"
                                                value={arxivId}
                                                onChange={(e) => setArxivId(e.target.value)}
                                                placeholder="2301.12345"
                                                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                required
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium mb-2">Lab</label>
                                            <select
                                                value={newPaperLabCode}
                                                onChange={(e) => setNewPaperLabCode(e.target.value)}
                                                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            >
                                                {labs?.map((lab) => (
                                                    <option key={lab.id} value={lab.code}>
                                                        {lab.name} ({lab.code})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="flex gap-2">
                                            <button
                                                type="submit"
                                                disabled={addPaperMutation.isPending}
                                                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-700 disabled:cursor-not-allowed rounded-lg text-sm font-medium transition-colors"
                                            >
                                                {addPaperMutation.isPending ? (
                                                    <>
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                        Adding...
                                                    </>
                                                ) : (
                                                    <>
                                                        <Plus className="w-4 h-4" />
                                                        Add Paper
                                                    </>
                                                )}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowAddPaper(false);
                                                    setArxivId("");
                                                }}
                                                className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm font-medium transition-colors"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </form>
                                )}
                            </div>

                            {/* Papers List */}
                            <div className="p-4">
                                <h2 className="text-lg font-semibold mb-3">
                                    Papers ({papers?.length || 0})
                                </h2>
                                <div className="space-y-3">
                                    {papers?.map((paper) => (
                                        <div
                                            key={paper.id}
                                            className="bg-gray-900 rounded-lg p-4 space-y-3"
                                        >
                                            <div>
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="flex-1 min-w-0">
                                                        <h3 className="font-medium text-sm line-clamp-2">
                                                            {paper.title}
                                                        </h3>
                                                        <p className="text-xs text-gray-400 mt-1">
                                                            {paper.authors}
                                                        </p>
                                                        <p className="text-xs text-gray-500 mt-1">
                                                            arXiv: {paper.arxiv_id}
                                                        </p>
                                                    </div>
                                                    <button
                                                        onClick={() => handleDeletePaper(paper.id, paper.title)}
                                                        className="p-2 text-red-400 hover:text-red-300 hover:bg-red-900/20 rounded-lg transition-colors flex-shrink-0"
                                                        title="Delete paper"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="flex items-end gap-2">
                                                <div className="flex-1">
                                                    <label className="block text-xs text-gray-400 mb-1">
                                                        Current Lab: {paper.lab_name || "None"} ({paper.lab_code || "N/A"})
                                                    </label>
                                                    <select
                                                        value={selectedPaperId === paper.id ? selectedLabId || "" : paper.lab_id || ""}
                                                        onChange={(e) => {
                                                            setSelectedPaperId(paper.id);
                                                            setSelectedLabId(Number(e.target.value));
                                                        }}
                                                        className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                    >
                                                        {labs?.map((lab) => (
                                                            <option key={lab.id} value={lab.id}>
                                                                {lab.name} ({lab.code})
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                                <button
                                                    onClick={handleUpdatePaperLab}
                                                    disabled={
                                                        selectedPaperId !== paper.id ||
                                                        selectedLabId === paper.lab_id ||
                                                        updatePaperLabMutation.isPending
                                                    }
                                                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:cursor-not-allowed rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                                                >
                                                    {updatePaperLabMutation.isPending &&
                                                        selectedPaperId === paper.id ? (
                                                        <>
                                                            <Loader2 className="w-4 h-4 animate-spin" />
                                                            Saving
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Save className="w-4 h-4" />
                                                            Update
                                                        </>
                                                    )}
                                                </button>
                                            </div>
                                        </div>
                                    ))}

                                    {papers?.length === 0 && (
                                        <div className="text-center py-8 text-gray-400">
                                            No papers found. Add papers using arXiv ID above.
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Users Tab Content */}
                    {activeTab === "users" && (
                        <div className="space-y-6">
                            {/* User Management Section */}
                            <div className="p-4">
                                <h2 className="text-lg font-semibold mb-3">
                                    Manage Users
                                </h2>
                                <div className="space-y-3">
                                    {users?.map((user) => (
                                        <div
                                            key={user.id}
                                            className="bg-gray-900 rounded-lg p-4 space-y-3"
                                        >
                                            <div>
                                                <div className="flex items-center justify-between">
                                                    <div>
                                                        <h3 className="font-medium text-sm">{user.username}</h3>
                                                        <p className="text-xs text-gray-400">{user.email}</p>
                                                    </div>
                                                    <div className="text-xs text-gray-500 bg-gray-800 px-2 py-1 rounded">
                                                        {user.role}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2 pt-2 border-t border-gray-800/50">
                                                <div className="flex-1">
                                                    <select
                                                        value={selectedUserId === user.id ? selectedRole : user.role}
                                                        onChange={(e) => {
                                                            setSelectedUserId(user.id);
                                                            setSelectedRole(e.target.value);
                                                        }}
                                                        className="w-full px-2 py-1.5 bg-gray-800 border border-gray-700 rounded text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                                                    >
                                                        <option value="student">Student</option>
                                                        <option value="faculty">Faculty</option>
                                                        <option value="lab_admin">Lab Admin</option>
                                                        <option value="super_admin">Super Admin</option>
                                                    </select>
                                                </div>
                                                <button
                                                    onClick={() => handleUpdateUserRole(user.id)}
                                                    disabled={
                                                        (selectedUserId !== user.id) ||
                                                        (selectedUserId === user.id && selectedRole === user.role) ||
                                                        updateUserRoleMutation.isPending
                                                    }
                                                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:cursor-not-allowed rounded text-xs font-medium transition-colors"
                                                >
                                                    {updateUserRoleMutation.isPending && selectedUserId === user.id ? (
                                                        <Loader2 className="w-3 h-3 animate-spin" />
                                                    ) : (
                                                        "Save"
                                                    )}
                                                </button>
                                            </div>
                                        </div>
                                    ))}

                                    {users?.length === 0 && (
                                        <div className="text-center py-8 text-gray-400">
                                            No users found.
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Podcasts Tab Content */}
                     {activeTab === "podcasts" && (
                        <div className="space-y-4">
                            {/* Generate Podcast Section */}
                            <div className="p-4 border-b border-gray-800">
                                <div className="flex items-center justify-between mb-3">
                                    <h2 className="text-lg font-semibold">Generate Podcast</h2>
                                    <button
                                        onClick={() => setShowGeneratePodcast(!showGeneratePodcast)}
                                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium transition-colors"
                                    >
                                        <Plus className="w-4 h-4" />
                                        Generate New
                                    </button>
                                </div>

                                {showGeneratePodcast && (
                                    <form onSubmit={handleGeneratePodcast} className="bg-gray-900 rounded-lg p-4 space-y-3">
                                        <div>
                                            <label className="block text-sm font-medium mb-2">
                                                arXiv ID (e.g., 2301.12345)
                                            </label>
                                            <input
                                                type="text"
                                                value={podcastArxivId}
                                                onChange={(e) => setPodcastArxivId(e.target.value)}
                                                placeholder="2301.12345"
                                                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                required
                                            />
                                            <p className="text-xs text-gray-400 mt-1">
                                                Generation happens in the background. You'll be notified when it's done.
                                            </p>
                                        </div>
                                        <div className="flex gap-2">
                                            <button
                                                type="submit"
                                                disabled={generatePodcastMutation.isPending}
                                                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-700 disabled:cursor-not-allowed rounded-lg text-sm font-medium transition-colors"
                                            >
                                                {generatePodcastMutation.isPending ? (
                                                    <>
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                        Starting...
                                                    </>
                                                ) : (
                                                    <>
                                                        <Plus className="w-4 h-4" />
                                                        Start Generation
                                                    </>
                                                )}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowGeneratePodcast(false);
                                                    setPodcastArxivId("");
                                                }}
                                                className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm font-medium transition-colors"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </form>
                                )}
                            </div>

                            {/* Podcasts List */}
                            <div className="p-4">
                                <h2 className="text-lg font-semibold mb-3">
                                    Podcasts ({podcasts?.length || 0})
                                </h2>
                                <div className="space-y-3">
                                    {podcasts?.map((podcast) => (
                                        <div
                                            key={podcast.id}
                                            className="bg-gray-900 rounded-lg p-4 space-y-3"
                                        >
                                            <div>
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="flex-1 min-w-0">
                                                        <h3 className="font-medium text-sm line-clamp-2">
                                                            {podcast.title}
                                                        </h3>
                                                        <p className="text-xs text-gray-400 mt-1 line-clamp-2">
                                                            {podcast.description}
                                                        </p>
                                                        {podcast.paper_url && (
                                                            <a 
                                                                href={podcast.paper_url} 
                                                                target="_blank" 
                                                                rel="noopener noreferrer"
                                                                className="text-xs text-blue-400 hover:text-blue-300 mt-1 inline-block"
                                                            >
                                                                View Paper
                                                            </a>
                                                        )}
                                                    </div>
                                                    <button
                                                        onClick={() => handleDeletePodcast(podcast.id, podcast.title)}
                                                        className="p-2 text-red-400 hover:text-red-300 hover:bg-red-900/20 rounded-lg transition-colors flex-shrink-0"
                                                        title="Delete podcast"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 text-xs text-gray-500 border-t border-gray-800 pt-2 mt-2">
                                                <span>ID: {podcast.id}</span>
                                                <span>•</span>
                                                <span>{new Date(podcast.created_at).toLocaleDateString()}</span>
                                                {podcast.duration && (
                                                    <>
                                                        <span>•</span>
                                                        <span>{Math.floor(podcast.duration / 60)}:{(podcast.duration % 60).toString().padStart(2, '0')}</span>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    ))}

                                    {podcasts?.length === 0 && (
                                        <div className="text-center py-8 text-gray-400">
                                            No podcasts found.
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Communities Tab Content */}
                    {activeTab === "communities" && (
                        <div className="space-y-4">
                            {/* Create Community Section */}
                            <div className="p-4 border-b border-gray-800">
                                <div className="flex items-center justify-between mb-3">
                                    <h2 className="text-lg font-semibold">Create Community</h2>
                                    <button
                                        onClick={() => setShowCreateCommunity(!showCreateCommunity)}
                                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium transition-colors"
                                    >
                                        <Plus className="w-4 h-4" />
                                        Create New
                                    </button>
                                </div>

                                {showCreateCommunity && (
                                    <form onSubmit={handleCreateCommunity} className="bg-gray-900 rounded-lg p-4 space-y-3">
                                        <div>
                                            <label className="block text-sm font-medium mb-2">
                                                Community Name (unique identifier)
                                            </label>
                                            <input
                                                type="text"
                                                value={communityName}
                                                onChange={(e) => setCommunityName(e.target.value)}
                                                placeholder="e.g., machine_learning"
                                                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                required
                                            />
                                            <p className="text-xs text-gray-400 mt-1">
                                                This will be used in URLs (r/{communityName || 'name'})
                                            </p>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium mb-2">
                                                Display Name
                                            </label>
                                            <input
                                                type="text"
                                                value={communityDisplayName}
                                                onChange={(e) => setCommunityDisplayName(e.target.value)}
                                                placeholder="e.g., Machine Learning"
                                                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                required
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium mb-2">
                                                Description
                                            </label>
                                            <textarea
                                                value={communityDescription}
                                                onChange={(e) => setCommunityDescription(e.target.value)}
                                                placeholder="Describe what this community is about..."
                                                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[100px]"
                                                required
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium mb-2">
                                                Research Field (optional)
                                            </label>
                                            <input
                                                type="text"
                                                value={communityResearchField}
                                                onChange={(e) => setCommunityResearchField(e.target.value)}
                                                placeholder="e.g., Artificial Intelligence"
                                                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                        </div>
                                        <div className="flex gap-2">
                                            <button
                                                type="submit"
                                                disabled={createCommunityMutation.isPending}
                                                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-700 disabled:cursor-not-allowed rounded-lg text-sm font-medium transition-colors"
                                            >
                                                {createCommunityMutation.isPending ? (
                                                    <>
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                        Creating...
                                                    </>
                                                ) : (
                                                    <>
                                                        <Plus className="w-4 h-4" />
                                                        Create Community
                                                    </>
                                                )}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowCreateCommunity(false);
                                                    setCommunityName("");
                                                    setCommunityDisplayName("");
                                                    setCommunityDescription("");
                                                    setCommunityResearchField("");
                                                }}
                                                className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm font-medium transition-colors"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </form>
                                )}
                            </div>

                            {/* Communities List */}
                            <div className="p-4">
                                <h2 className="text-lg font-semibold mb-3">
                                    Communities ({communities?.length || 0})
                                </h2>
                                <div className="space-y-3">
                                    {communities?.map((community) => (
                                        <div
                                            key={community.id}
                                            className="bg-gray-900 rounded-lg p-4 space-y-3"
                                        >
                                            <div>
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="flex-1 min-w-0">
                                                        <h3 className="font-medium text-sm">
                                                            {community.display_name}
                                                        </h3>
                                                        <p className="text-xs text-blue-400 mt-0.5">
                                                            r/{community.name}
                                                        </p>
                                                        <p className="text-xs text-gray-400 mt-1 line-clamp-2">
                                                            {community.description}
                                                        </p>
                                                    </div>
                                                    <button
                                                        onClick={() => handleDeleteCommunity(community.id, community.display_name)}
                                                        className="p-2 text-red-400 hover:text-red-300 hover:bg-red-900/30 rounded-lg transition-colors"
                                                        title="Delete community"
                                                        disabled={deleteCommunityMutation.isPending}
                                                    >
                                                        {deleteCommunityMutation.isPending ? (
                                                            <Loader2 className="w-4 h-4 animate-spin" />
                                                        ) : (
                                                            <Trash2 className="w-4 h-4" />
                                                        )}
                                                    </button>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 text-xs text-gray-500 border-t border-gray-800 pt-2 mt-2">
                                                <span>ID: {community.id}</span>
                                                <span>•</span>
                                                <span>{community.member_count} members</span>
                                                {community.research_field && (
                                                    <>
                                                        <span>•</span>
                                                        <span className="px-1.5 py-0.5 bg-gray-800 rounded text-gray-300">
                                                            {community.research_field}
                                                        </span>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    ))}

                                    {communities?.length === 0 && (
                                        <div className="text-center py-8 text-gray-400">
                                            No communities found. Create one above!
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Analytics Tab */}
                    {activeTab === "analytics" && (
                        <div className="pb-24">
                            {/* API Errors */}
                            {systemStatsError && (
                                <div className="mx-4 mt-4 p-4 bg-red-900/20 border border-red-500 rounded-lg">
                                    <p className="text-sm text-red-200">❌ Error loading analytics: {(systemStatsError as any)?.message || "Unknown error"}</p>
                                    <p className="text-xs text-red-300 mt-1">Check browser console for details</p>
                                </div>
                            )}

                            {/* System Overview */}
                            <div className="p-4 border-b border-gray-800">
                                <div className="flex items-center gap-2 mb-4">
                                    <BarChart3 className="w-5 h-5 text-blue-400" />
                                    <h2 className="text-lg font-semibold">System Analytics</h2>
                                </div>
                                
                                {systemStatsLoading ? (
                                    <div className="grid grid-cols-2 gap-3 animate-pulse">
                                        {[1, 2, 3, 4].map(i => (
                                            <div key={i} className="bg-gray-900 rounded-lg p-4 h-24"></div>
                                        ))}
                                    </div>
                                ) : systemStats ? (
                                    <div className="space-y-4">
                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="bg-gray-900 rounded-lg p-4">
                                                <p className="text-gray-400 text-sm">Total Users</p>
                                                <p className="text-2xl font-bold text-blue-400">{systemStats.total_users}</p>
                                            </div>
                                            <div className="bg-gray-900 rounded-lg p-4">
                                                <p className="text-gray-400 text-sm">Total Interactions</p>
                                                <p className="text-2xl font-bold text-green-400">{systemStats.total_interactions}</p>
                                            </div>
                                            <div className="bg-gray-900 rounded-lg p-4 col-span-2">
                                                <p className="text-gray-400 text-sm">Active Preferences</p>
                                                <p className="text-2xl font-bold text-purple-400">{systemStats.total_preferences}</p>
                                            </div>
                                        </div>
                                        
                                        {systemStats.top_categories && systemStats.top_categories.length > 0 ? (
                                            <div className="bg-gray-900 rounded-lg p-4">
                                                <h3 className="text-sm font-semibold mb-3 text-gray-300">Top 5 Categories</h3>
                                                <div className="space-y-2">
                                                    {systemStats.top_categories.slice(0, 5).map((cat, idx) => (
                                                        <div key={cat.category_code} className="flex items-center justify-between">
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-xs font-mono text-gray-500">#{idx + 1}</span>
                                                                <span className="text-sm font-medium">{cat.category_code}</span>
                                                            </div>
                                                            <div className="text-right">
                                                                <p className="text-sm font-semibold">{cat.total_interactions}</p>
                                                                <p className="text-xs text-gray-500">{cat.unique_users} users</p>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="bg-gray-900 rounded-lg p-4 text-center text-gray-400">
                                                <p className="text-sm">No category data yet. Users need to swipe reels or like posts first!</p>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="text-center py-8 text-gray-400">
                                        <p className="text-sm">No analytics data available yet.</p>
                                        <p className="text-xs mt-2">Users need to interact with reels and posts to generate data.</p>
                                    </div>
                                )}
                            </div>

                            {/* Category Leaderboard */}
                            <div className="p-4 border-b border-gray-800">
                                <h2 className="text-lg font-semibold mb-4">Category Leaderboard</h2>
                                {leaderboardLoading ? (
                                    <div className="space-y-2 animate-pulse">
                                        {[1, 2, 3, 4, 5].map(i => (
                                            <div key={i} className="bg-gray-900 rounded-lg p-3 h-16"></div>
                                        ))}
                                    </div>
                                ) : categoryLeaderboard && categoryLeaderboard.length > 0 ? (
                                    <div className="space-y-2">
                                        {categoryLeaderboard.map((cat, idx) => (
                                            <div key={cat.category_code} className="bg-gray-900 rounded-lg p-3">
                                                <div className="flex items-center justify-between mb-1">
                                                    <div className="flex items-center gap-2">
                                                        <span className={`text-sm font-bold ${idx === 0 ? 'text-yellow-400' : idx === 1 ? 'text-gray-300' : idx === 2 ? 'text-orange-400' : 'text-gray-500'}`}>
                                                            #{idx + 1}
                                                        </span>
                                                        <span className="text-sm font-medium">{cat.category_code}</span>
                                                    </div>
                                                    <span className="text-sm font-semibold text-blue-400">{cat.total_interactions}</span>
                                                </div>
                                                <div className="flex items-center gap-4 text-xs text-gray-500">
                                                    <span>{cat.unique_users} users</span>
                                                    <span>Avg: {cat.avg_score_per_user?.toFixed(1) ?? '0.0'}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center py-8 text-gray-400">
                                        <p className="text-sm">No category leaderboard data yet</p>
                                    </div>
                                )}
                            </div>

                            {/* Top Users */}
                            <div className="p-4 border-b border-gray-800">
                                <h2 className="text-lg font-semibold mb-4">Most Active Users</h2>
                                {topUsersLoading ? (
                                    <div className="space-y-2 animate-pulse">
                                        {[1, 2, 3].map(i => (
                                            <div key={i} className="bg-gray-900 rounded-lg p-3 h-20"></div>
                                        ))}
                                    </div>
                                ) : topUsers && topUsers.length > 0 ? (
                                    <div className="space-y-2">
                                        {topUsers.map((user) => (
                                            <div key={user.user_id} className="bg-gray-900 rounded-lg p-3">
                                                <div className="flex items-center justify-between mb-1">
                                                    <div>
                                                        <p className="text-sm font-medium">{user.username}</p>
                                                        <p className="text-xs text-gray-500">{user.email}</p>
                                                    </div>
                                                    <button
                                                        onClick={() => setSelectedAnalyticsUserId(user.user_id)}
                                                        className="px-3 py-1 bg-blue-600 hover:bg-blue-700 rounded text-xs font-medium transition-colors"
                                                    >
                                                        View Stats
                                                    </button>
                                                </div>
                                                <div className="flex items-center gap-4 text-xs text-gray-500">
                                                    <span>{user.total_interactions} interactions</span>
                                                    <span>{user.categories_engaged} categories</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center py-8 text-gray-400">
                                        <p className="text-sm">No active users with preferences yet</p>
                                    </div>
                                )}
                            </div>

                            {/* Recent Activity */}
                            <div className="p-4 border-b border-gray-800">
                                <h2 className="text-lg font-semibold mb-4">Recent Activity (24h)</h2>
                                {recentActivityLoading ? (
                                    <div className="space-y-2 animate-pulse">
                                        {[1, 2, 3, 4].map(i => (
                                            <div key={i} className="bg-gray-900 rounded-lg p-2 h-12"></div>
                                        ))}
                                    </div>
                                ) : recentActivity && recentActivity.length > 0 ? (
                                    <div className="space-y-1 max-h-96 overflow-y-auto">
                                        {recentActivity.map((activity, idx) => (
                                            <div key={idx} className="bg-gray-900 rounded-lg p-2 flex items-center justify-between text-xs">
                                                <div>
                                                    <span className="font-medium">{activity.username}</span>
                                                    <span className="text-gray-500 mx-2">→</span>
                                                    <span className="text-blue-400">{activity.category_code}</span>
                                                </div>
                                                <span className="text-gray-500">
                                                    {new Date(activity.updated_at).toLocaleTimeString()}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center py-8 text-gray-400">
                                        No recent activity in the last 24 hours
                                    </div>
                                )}
                            </div>

                            {/* User Stats Viewer */}
                            {selectedAnalyticsUserId && (
                                <div className="p-4">
                                    <div className="flex items-center justify-between mb-4">
                                        <h2 className="text-lg font-semibold">User Stats</h2>
                                        <button
                                            onClick={() => setSelectedAnalyticsUserId(null)}
                                            className="text-sm text-gray-400 hover:text-gray-300"
                                        >
                                            Close
                                        </button>
                                    </div>
                                    
                                    {userStatsLoading ? (
                                        <div className="bg-gray-900 rounded-lg p-4 h-48 animate-pulse"></div>
                                    ) : userStats ? (
                                        <div className="bg-gray-900 rounded-lg p-4 space-y-4">
                                            <div className="grid grid-cols-2 gap-3">
                                                <div>
                                                    <p className="text-xs text-gray-400">User ID</p>
                                                    <p className="text-sm font-medium">{userStats.user_id}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-400">Total Interactions</p>
                                                    <p className="text-sm font-medium">{userStats.total_interactions}</p>
                                                </div>
                                                <div className="col-span-2">
                                                    <p className="text-xs text-gray-400">Categories Engaged</p>
                                                    <p className="text-sm font-medium">{userStats.categories_engaged}</p>
                                                </div>
                                            </div>
                                            
                                            <div>
                                                <h3 className="text-sm font-semibold mb-2 text-gray-300">Top 5 Categories</h3>
                                                <div className="space-y-2">
                                                    {userStats.top_categories.slice(0, 5).map((cat, idx) => (
                                                        <div key={cat.category_code} className="flex items-center justify-between">
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-xs font-mono text-gray-500">#{idx + 1}</span>
                                                                <span className="text-sm">{cat.category_code}</span>
                                                            </div>
                                                            <div className="text-right">
                                                                <p className="text-sm font-semibold">{cat.percentage.toFixed(1)}%</p>
                                                                <p className="text-xs text-gray-500">{cat.interaction_count} interactions</p>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    ) : null}
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
