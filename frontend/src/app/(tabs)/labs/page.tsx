"use client";

import { useQuery } from "@tanstack/react-query";
import { FlaskConical, Loader2, ExternalLink, Search } from "lucide-react";
import { api } from "@/lib/api";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";

export default function LabsPage() {
    const [searchQuery, setSearchQuery] = useState("");

    const { data: labs, isLoading } = useQuery({
        queryKey: ["labs"],
        queryFn: () => api.labs.getAll(),
        staleTime: 1000 * 60 * 5, // Cache for 5 minutes
    });

    // Filter labs based on search query
    const filteredLabs = labs?.filter((lab: any) => {
        if (!searchQuery) return true;
        const query = searchQuery.toLowerCase();
        return (
            lab.name.toLowerCase().includes(query) ||
            lab.field_of_study?.toLowerCase().includes(query) ||
            lab.description?.toLowerCase().includes(query) ||
            lab.code.toLowerCase().includes(query)
        );
    });

    if (isLoading) {
        return (
            <div className="h-full bg-ig-black flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-ig-secondary" />
            </div>
        );
    }

    return (
        <div className="min-h-full bg-ig-black text-white">
            {/* Header */}
            <div className="sticky top-0 z-10 bg-ig-black/95 backdrop-blur border-b border-ig-stroke px-4 py-3 shadow-sm">
                <div className="max-w-3xl mx-auto">
                    <div className="flex items-center gap-3 mb-3">
                        <FlaskConical className="w-6 h-6 text-blue-500" />
                        <div>
                            <h1 className="text-xl font-bold text-white">Research Labs</h1>
                            <p className="text-sm text-ig-secondary mt-0.5 font-medium">
                                Explore {labs?.length || 0} labs
                            </p>
                        </div>
                    </div>

                    {/* Search */}
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ig-secondary" />
                        <input
                            type="text"
                            placeholder="Search labs..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full bg-ig-elevated border border-ig-stroke rounded-lg py-2 pl-10 pr-4 text-sm text-white placeholder:text-ig-secondary focus:outline-none focus:border-blue-500 transition-colors"
                        />
                    </div>
                </div>
            </div>

            {/* Labs Grid */}
            <div className="max-w-3xl mx-auto px-4 py-6">
                {filteredLabs && filteredLabs.length > 0 ? (
                    <div className="grid grid-cols-1 gap-4">
                        {filteredLabs.map((lab: any) => (
                            <Link
                                key={lab.id}
                                href={`/labs/${lab.code}`}
                                className="block group"
                            >
                                <div className="bg-ig-elevated border border-ig-stroke rounded-xl p-4 hover:border-blue-500/50 transition-all duration-200">
                                    <div className="flex items-start gap-3">
                                        {/* Lab Icon */}
                                        <div className="w-12 h-12 rounded-lg border border-ig-stroke bg-ig-black flex-shrink-0 overflow-hidden">
                                            {lab.image_url ? (
                                                <img
                                                    src={lab.image_url}
                                                    alt={lab.name}
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center bg-gradient-to-tr from-blue-500 to-purple-600 text-sm font-bold text-white">
                                                    {lab.code}
                                                </div>
                                            )}
                                        </div>

                                        {/* Lab Info */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex-1 min-w-0">
                                                    <h3 className="text-base font-semibold text-white group-hover:text-blue-400 transition-colors">
                                                        {lab.name}
                                                    </h3>
                                                    <p className="text-xs text-ig-secondary mt-0.5 truncate">
                                                        {lab.field_of_study}
                                                    </p>
                                                </div>
                                                <span className="text-xs font-mono text-ig-secondary bg-ig-black px-2 py-1 rounded border border-ig-stroke flex-shrink-0">
                                                    {lab.code}
                                                </span>
                                            </div>

                                            {lab.description && (
                                                <p className="text-sm text-white/70 mt-2 line-clamp-2">
                                                    {lab.description}
                                                </p>
                                            )}

                                            {lab.website && (
                                                <div className="flex items-center gap-1.5 mt-2 text-xs text-blue-400">
                                                    <ExternalLink className="w-3 h-3" />
                                                    <span className="truncate">{lab.website}</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </Link>
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-20 text-ig-secondary">
                        <FlaskConical className="w-12 h-12 mb-4 text-ig-secondary/50" />
                        <p className="text-base font-medium mb-1">No labs found</p>
                        <p className="text-sm text-ig-secondary/70">
                            {searchQuery
                                ? "Try different search terms"
                                : "No labs available"}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
