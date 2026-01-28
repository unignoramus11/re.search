"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  Search,
  Loader2,
  X,
  FileText,
  Video,
  Headphones,
  Users,
  MessageSquare,
  Sparkles,
  TrendingUp,
  FlaskConical,
} from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

// Search Components
import { SearchPostCard } from "@/components/explore/SearchPostCard";
import { SearchReelCard } from "@/components/explore/SearchReelCard";
import { SearchPodcastCard } from "@/components/explore/SearchPodcastCard";
import { SearchUserCard } from "@/components/explore/SearchUserCard";
import { SearchCommunityCard } from "@/components/explore/SearchCommunityCard";
import { SearchDiscussionCard } from "@/components/explore/SearchDiscussionCard";
import { SearchResultSection } from "@/components/explore/SearchResultSection";
import { PaperGridItem } from "@/components/explore/PaperGridItem";
import { LabListItem } from "@/components/explore/LabListItem";

type FilterType =
  | "all"
  | "posts"
  | "reels"
  | "podcasts"
  | "users"
  | "communities"
  | "discussions";

const filters: { id: FilterType; label: string; icon: any }[] = [
  { id: "all", label: "All", icon: Sparkles },
  { id: "posts", label: "Posts", icon: FileText },
  { id: "reels", label: "Reels", icon: Video },
  { id: "podcasts", label: "Podcasts", icon: Headphones },
  { id: "users", label: "Users", icon: Users },
  { id: "communities", label: "Communities", icon: MessageSquare },
  { id: "discussions", label: "Discussions", icon: MessageSquare },
];

// Debounce hook
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => clearTimeout(handler);
  }, [value, delay]);

  return debouncedValue;
}

export default function ExplorePage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const debouncedQuery = useDebounce(searchQuery, 300);
  const isSearching = debouncedQuery.length >= 2;

  // Unified search query
  const {
    data: searchResults,
    isLoading: loadingSearch,
    isFetching: fetchingSearch,
  } = useQuery({
    queryKey: ["unified-search", debouncedQuery],
    queryFn: () => api.search.all(debouncedQuery, 15),
    enabled: isSearching,
    staleTime: 1000 * 60, // Cache for 1 minute
  });

  // "For You" trending papers (shown when not searching) - FROM DATABASE
  const { data: trendingPapers, isLoading: loadingTrending } = useQuery({
    queryKey: ["explore-trending"],
    queryFn: () => api.arxiv.getPapersFromDb(undefined, 9),
    enabled: !isSearching,
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
    refetchOnWindowFocus: false,
  });

  // Labs (shown when not searching)
  const { data: labs, isLoading: loadingLabs } = useQuery({
    queryKey: ["explore-labs"],
    queryFn: () => api.labs.getAll(),
    enabled: !isSearching,
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
    refetchOnWindowFocus: false,
  });

  const handleClearSearch = useCallback(() => {
    setSearchQuery("");
    setActiveFilter("all");
  }, []);

  // Filter results based on active filter
  const filteredResults = useMemo(() => {
    if (!searchResults) return null;

    if (activeFilter === "all") return searchResults;

    return {
      ...searchResults,
      posts: activeFilter === "posts" ? searchResults.posts : [],
      reels: activeFilter === "reels" ? searchResults.reels : [],
      podcasts: activeFilter === "podcasts" ? searchResults.podcasts : [],
      users: activeFilter === "users" ? searchResults.users : [],
      communities:
        activeFilter === "communities" ? searchResults.communities : [],
      discussions:
        activeFilter === "discussions" ? searchResults.discussions : [],
    };
  }, [searchResults, activeFilter]);

  // Check if we have any results
  const hasResults =
    filteredResults &&
    (filteredResults.posts.length > 0 ||
      filteredResults.reels.length > 0 ||
      filteredResults.podcasts.length > 0 ||
      filteredResults.users.length > 0 ||
      filteredResults.communities.length > 0 ||
      filteredResults.discussions.length > 0);

  // Render search results
  const renderSearchResults = () => {
    if (loadingSearch && !searchResults) {
      return (
        <div className="flex flex-col items-center justify-center py-20 text-neutral-400">
          <Loader2 className="w-8 h-8 animate-spin mb-4" />
          <p className="text-sm">Searching...</p>
        </div>
      );
    }

    if (!hasResults && isSearching) {
      return (
        <div className="flex flex-col items-center justify-center py-20 text-neutral-400">
          <Search className="w-12 h-12 mb-4 text-neutral-600" />
          <p className="text-base font-medium mb-1">No results found</p>
          <p className="text-sm text-neutral-500">
            Try different keywords or filters
          </p>
        </div>
      );
    }

    if (!filteredResults) return null;

    return (
      <div className="pb-2">
        {/* Posts Grid */}
        {filteredResults.posts.length > 0 && (
          <SearchResultSection
            title="Posts"
            icon={FileText}
            count={filteredResults.posts.length}
            layout="grid"
            gridCols={3}
          >
            {filteredResults.posts.slice(0, 6).map((post: any) => (
              <SearchPostCard
                key={post.id}
                id={post.id}
                content={post.content}
                likeCount={post.like_count}
                imageUrl={post.image_url}
                paper={post.paper}
                author={post.author}
              />
            ))}
          </SearchResultSection>
        )}

        {/* Reels Grid */}
        {filteredResults.reels.length > 0 && (
          <SearchResultSection
            title="Reels"
            icon={Video}
            count={filteredResults.reels.length}
            layout="grid"
            gridCols={2}
          >
            <div className="col-span-2 grid grid-cols-2 gap-3 px-4">
              {filteredResults.reels.slice(0, 4).map((reel: any) => (
                <SearchReelCard
                  key={reel.id}
                  id={reel.id}
                  caption={reel.caption}
                  videoUrl={reel.video_url}
                  thumbnailUrl={reel.thumbnail_url}
                  likeCount={reel.like_count}
                  dislikeCount={reel.dislike_count}
                  paper={reel.paper}
                />
              ))}
            </div>
          </SearchResultSection>
        )}

        {/* Podcasts List */}
        {filteredResults.podcasts.length > 0 && (
          <SearchResultSection
            title="Podcasts"
            icon={Headphones}
            count={filteredResults.podcasts.length}
            layout="list"
          >
            {filteredResults.podcasts.slice(0, 4).map((podcast: any) => (
              <SearchPodcastCard
                key={podcast.id}
                id={podcast.id}
                title={podcast.title}
                description={podcast.description}
                duration={podcast.duration}
                audioUrl={podcast.audio_url}
                paper={podcast.paper}
              />
            ))}
          </SearchResultSection>
        )}

        {/* Users List */}
        {filteredResults.users.length > 0 && (
          <SearchResultSection
            title="Users"
            icon={Users}
            count={filteredResults.users.length}
            layout="list"
          >
            {filteredResults.users.slice(0, 4).map((user: any) => (
              <SearchUserCard
                key={user.id}
                id={user.id}
                username={user.username}
                fullName={user.full_name}
                bio={user.bio}
                profilePic={user.profile_pic}
                affiliation={user.affiliation}
                researchInterests={user.research_interests}
                followersCount={user.followers_count}
              />
            ))}
          </SearchResultSection>
        )}

        {/* Communities List */}
        {filteredResults.communities.length > 0 && (
          <SearchResultSection
            title="Communities"
            icon={MessageSquare}
            count={filteredResults.communities.length}
            layout="list"
          >
            {filteredResults.communities.slice(0, 4).map((community: any) => (
              <SearchCommunityCard
                key={community.id}
                id={community.id}
                name={community.name}
                displayName={community.display_name}
                description={community.description}
                iconUrl={community.icon_url}
                memberCount={community.member_count}
                researchField={community.research_field}
              />
            ))}
          </SearchResultSection>
        )}

        {/* Discussions List */}
        {filteredResults.discussions.length > 0 && (
          <SearchResultSection
            title="Discussions"
            icon={MessageSquare}
            count={filteredResults.discussions.length}
            layout="list"
          >
            {filteredResults.discussions.slice(0, 4).map((discussion: any) => (
              <SearchDiscussionCard
                key={discussion.id}
                id={discussion.id}
                title={discussion.title}
                content={discussion.content}
                upvotes={discussion.upvotes}
                downvotes={discussion.downvotes}
                views={discussion.views}
                discussionType={discussion.discussion_type}
                createdAt={discussion.created_at}
                communityId={discussion.community_id}
                authorId={discussion.author_id}
              />
            ))}
          </SearchResultSection>
        )}
      </div>
    );
  };

  // Render "For You" content (when not searching)
  const renderForYouContent = () => {
    if (loadingTrending || loadingLabs) {
      return (
        <div className="flex flex-col items-center justify-center py-20 text-neutral-400">
          <Loader2 className="w-8 h-8 animate-spin mb-4" />
          <p className="text-sm">Loading content...</p>
        </div>
      );
    }

    return (
      <div className="pb-2">
        {/* Trending Papers Section */}
        <SearchResultSection
          title="Recommended Papers"
          icon={TrendingUp}
          count={trendingPapers?.length || 0}
          layout="grid"
          gridCols={3}
        >
          {trendingPapers?.slice(0, 9).map((paper: any, idx: number) => (
            <PaperGridItem
              key={paper.arxiv_id || idx}
              title={paper.title}
              category={paper.categories?.[0] || "Research"}
              authors={paper.authors}
              publishedDate={paper.published_date}
              url={paper.url}
              postId={paper.post_id}
            />
          ))}
        </SearchResultSection>

        {/* Labs Section */}
        {labs && labs.length > 0 && (
          <SearchResultSection
            title="Research Labs"
            icon={FlaskConical}
            count={labs.length}
            onSeeAll={() => router.push("/labs")}
            layout="list"
          >
            {labs.slice(0, 5).map((lab: any) => (
              <LabListItem
                key={lab.id}
                name={lab.name}
                code={lab.code}
                field={lab.field_of_study}
                description={lab.description}
                imageUrl={lab.image_url}
              />
            ))}
          </SearchResultSection>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-full bg-black text-white flex flex-col">
      {/* Header with Search */}
      <div className="sticky top-0 z-20 bg-black/90 backdrop-blur-xl border-b border-neutral-800">
        {/* Search Bar */}
        <div className="px-4 pt-4 pb-3">
          <div
            className={cn(
              "relative flex items-center bg-neutral-900/80 rounded-2xl border transition-all duration-200",
              isSearchFocused
                ? "border-neutral-600 ring-1 ring-neutral-600"
                : "border-neutral-800",
            )}
          >
            <Search className="absolute left-4 w-5 h-5 text-neutral-400" />
            <input
              type="text"
              placeholder="Search posts, reels, users..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => setIsSearchFocused(false)}
              className="w-full bg-transparent py-3 pl-12 pr-12 text-sm text-white focus:outline-none placeholder:text-neutral-500"
            />

            {/* Loading indicator */}
            {fetchingSearch && (
              <div className="absolute right-12">
                <Loader2 className="w-4 h-4 animate-spin text-neutral-400" />
              </div>
            )}

            {/* Clear button */}
            <AnimatePresence>
              {searchQuery && (
                <motion.button
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  onClick={handleClearSearch}
                  className="absolute right-3 p-1 text-neutral-400 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Filter Chips (only show when searching) */}
        <AnimatePresence>
          {isSearching && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="flex items-center gap-2 px-4 pb-3 overflow-x-auto scrollbar-hide">
                {filters.map((filter) => {
                  const Icon = filter.icon;
                  const isActive = activeFilter === filter.id;

                  // Count for this filter
                  let count = 0;
                  if (searchResults) {
                    if (filter.id === "all") {
                      count =
                        searchResults.posts.length +
                        searchResults.reels.length +
                        searchResults.podcasts.length +
                        searchResults.users.length +
                        searchResults.communities.length +
                        searchResults.discussions.length;
                    } else if (filter.id === "posts")
                      count = searchResults.posts.length;
                    else if (filter.id === "reels")
                      count = searchResults.reels.length;
                    else if (filter.id === "podcasts")
                      count = searchResults.podcasts.length;
                    else if (filter.id === "users")
                      count = searchResults.users.length;
                    else if (filter.id === "communities")
                      count = searchResults.communities.length;
                    else if (filter.id === "discussions")
                      count = searchResults.discussions.length;
                  }

                  return (
                    <button
                      key={filter.id}
                      onClick={() => setActiveFilter(filter.id)}
                      className={cn(
                        "flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-all duration-200",
                        isActive
                          ? "bg-white text-black"
                          : "bg-neutral-800/80 text-neutral-300 hover:bg-neutral-700",
                      )}
                    >
                      <Icon className="w-4 h-4" />
                      {filter.label}
                      {count > 0 && (
                        <span
                          className={cn(
                            "text-xs px-1.5 py-0.5 rounded-full",
                            isActive ? "bg-black/20" : "bg-neutral-600",
                          )}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto pt-3">
        <AnimatePresence mode="wait">
          {isSearching ? (
            <motion.div
              key="search-results"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              {renderSearchResults()}
            </motion.div>
          ) : (
            <motion.div
              key="for-you"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              {renderForYouContent()}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
