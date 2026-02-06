"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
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
  FlaskConical,
} from "lucide-react";
import { api, Paper, User } from "@/lib/api";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useInView } from "framer-motion";

// Search Components
import { SearchPostCard } from "@/components/explore/SearchPostCard";
import { SearchReelCard } from "@/components/explore/SearchReelCard";
import { SearchPodcastCard } from "@/components/explore/SearchPodcastCard";
import { SearchUserCard } from "@/components/explore/SearchUserCard";
import { SearchCommunityCard } from "@/components/explore/SearchCommunityCard";
import { SearchDiscussionCard } from "@/components/explore/SearchDiscussionCard";
import { SearchResultSection } from "@/components/explore/SearchResultSection";
import { LabListItem } from "@/components/explore/LabListItem";
import type { LucideIcon } from "lucide-react";

type FilterType =
  | "all"
  | "posts"
  | "reels"
  | "podcasts"
  | "users"
  | "communities"
  | "discussions";

const filters: { id: FilterType; label: string; icon: LucideIcon }[] = [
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

// Infinite Scroll Component for specific categories
function CategorySearchResults({
  query,
  category,
}: {
  query: string;
  category: FilterType;
}) {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useInfiniteQuery({
      queryKey: ["search-category", query, category],
      queryFn: async ({ pageParam = 0 }) => {
        // Use the specific category filter
        return api.search.all(query, 20, pageParam, category);
      },
      initialPageParam: 0,
      getNextPageParam: (lastPage: unknown, allPages) => {
        // Determine if we should load more based on results count
        // We check the specific category array in the response
        const items = (lastPage as { [key: string]: unknown[] })[category];
        const itemsList = items as unknown as { length: number } | undefined;
        return itemsList && itemsList.length === 20
          ? allPages.length * 20
          : undefined;
      },
      enabled: !!query && category !== "all",
    });

  const loadMoreRef = useRef(null);
  const isInView = useInView(loadMoreRef);

  useEffect(() => {
    if (isInView && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [isInView, hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-neutral-400">
        <Loader2 className="w-8 h-8 animate-spin mb-4" />
        <p className="text-sm">Searching {category}...</p>
      </div>
    );
  }

  // Flatten data based on category
  const allItems =
    data?.pages.flatMap((page) => {
      const results = page as unknown as { [key: string]: unknown[] };
      return results[category] || [];
    }) || [];

  if (allItems.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-neutral-400">
        <Search className="w-12 h-12 mb-4 text-neutral-600" />
        <p className="text-base font-medium mb-1">No {category} found</p>
      </div>
    );
  }

  return (
    <div className="pb-4">
      <div
        className={cn(
          category === "posts"
            ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 px-4"
            : category === "reels"
              ? "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 px-4"
              : "flex flex-col gap-2 px-4",
        )}
      >
        {allItems.map((item: unknown) => {
          const itemObj = item as {
            id: number | string;
            [key: string]: unknown;
          };
          switch (category) {
            case "posts":
              return (
                <SearchPostCard
                  key={itemObj.id}
                  id={itemObj.id as number}
                  content={itemObj.content as string}
                  likeCount={itemObj.like_count as number}
                  imageUrl={itemObj.image_url as string | undefined}
                  paper={itemObj.paper as Paper | undefined}
                  author={
                    itemObj.author
                      ? {
                          ...(itemObj.author as User),
                          full_name:
                            (itemObj.author as User).full_name || undefined,
                        }
                      : undefined
                  }
                />
              );
            case "reels":
              return (
                <SearchReelCard
                  key={itemObj.id}
                  id={itemObj.id as number}
                  caption={itemObj.caption as string | undefined}
                  thumbnailUrl={itemObj.thumbnail_url as string | undefined}
                  likeCount={itemObj.like_count as number}
                  dislikeCount={itemObj.dislike_count as number}
                  paper={itemObj.paper as Paper | undefined}
                />
              );
            case "podcasts":
              return (
                <SearchPodcastCard
                  key={itemObj.id}
                  id={itemObj.id as number}
                  title={itemObj.title as string}
                  description={itemObj.description as string | undefined}
                  duration={itemObj.duration as number | undefined}
                  paper={itemObj.paper as Paper | undefined}
                />
              );
            case "users":
              return (
                <SearchUserCard
                  key={itemObj.id}
                  id={itemObj.id as number}
                  username={itemObj.username as string}
                  fullName={itemObj.full_name as string | undefined}
                  bio={itemObj.bio as string | undefined}
                  profilePic={itemObj.profile_pic as string | undefined}
                  affiliation={itemObj.affiliation as string | undefined}
                  researchInterests={
                    Array.isArray(itemObj.research_interests)
                      ? itemObj.research_interests.join(", ")
                      : typeof itemObj.research_interests === "string"
                        ? itemObj.research_interests
                        : undefined
                  }
                  followersCount={itemObj.followers_count as number}
                />
              );
            case "communities":
              return (
                <SearchCommunityCard
                  key={itemObj.id}
                  id={itemObj.id as number}
                  name={itemObj.name as string}
                  displayName={itemObj.display_name as string}
                  description={itemObj.description as string}
                  iconUrl={itemObj.icon_url as string | undefined}
                  memberCount={itemObj.member_count as number}
                  researchField={itemObj.research_field as string | undefined}
                />
              );
            case "discussions":
              return (
                <SearchDiscussionCard
                  key={itemObj.id}
                  id={itemObj.id as number}
                  title={itemObj.title as string}
                  content={itemObj.content as string}
                  upvotes={itemObj.upvotes as number}
                  downvotes={itemObj.downvotes as number}
                  views={itemObj.views as number}
                  discussionType={itemObj.discussion_type as string}
                  createdAt={itemObj.created_at as string}
                  communityId={itemObj.community_id as number}
                  authorId={itemObj.author_id as number}
                />
              );
            default:
              return null;
          }
        })}
      </div>

      {/* Load More Indicator */}
      {hasNextPage && (
        <div ref={loadMoreRef} className="flex justify-center py-6">
          <Loader2 className="w-6 h-6 animate-spin text-neutral-500" />
        </div>
      )}
    </div>
  );
}

export default function ExplorePage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const debouncedQuery = useDebounce(searchQuery, 300);
  const isSearching = debouncedQuery.length >= 2;

  // Unified search query (Only for "All" view)
  const {
    data: searchResults,
    isLoading: loadingSearch,
    isFetching: fetchingSearch,
  } = useQuery({
    queryKey: ["unified-search", debouncedQuery],
    queryFn: () => api.search.all(debouncedQuery, 10), // Reduced limit for "All" view
    enabled: isSearching && activeFilter === "all",
    staleTime: 1000 * 60, // Cache for 1 minute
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
    return searchResults;
  }, [searchResults]);

  // Check if we have any results in "All" view
  const hasResults =
    filteredResults &&
    (filteredResults.posts.length > 0 ||
      filteredResults.reels.length > 0 ||
      filteredResults.podcasts.length > 0 ||
      filteredResults.users.length > 0 ||
      filteredResults.communities.length > 0 ||
      filteredResults.discussions.length > 0);

  // Render "All Results" view
  const renderAllResults = () => {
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
        {/* Posts Grid - Horizontal Double Row */}
        {filteredResults.posts.length > 0 && (
          <SearchResultSection
            title="Posts"
            icon={FileText}
            count={filteredResults.posts.length}
            layout="horizontal-double"
            onSeeAll={() => setActiveFilter("posts")}
          >
            {filteredResults.posts.map((post) => (
              <SearchPostCard
                key={post.id}
                id={post.id}
                content={post.content}
                likeCount={post.like_count}
                imageUrl={post.image_url || undefined}
                paper={post.paper}
                author={
                  post.author
                    ? {
                        ...post.author,
                        full_name: post.author.full_name || undefined,
                      }
                    : undefined
                }
              />
            ))}
          </SearchResultSection>
        )}

        {/* Reels Grid - Horizontal Single Row */}
        {filteredResults.reels.length > 0 && (
          <SearchResultSection
            title="Reels"
            icon={Video}
            count={filteredResults.reels.length}
            layout="horizontal-single"
            onSeeAll={() => setActiveFilter("reels")}
          >
            {filteredResults.reels.map((reel) => (
              <SearchReelCard
                key={reel.id}
                id={reel.id}
                caption={reel.caption || undefined}
                videoUrl={reel.video_url || undefined}
                thumbnailUrl={reel.thumbnail_url || undefined}
                likeCount={reel.like_count}
                dislikeCount={reel.dislike_count}
                paper={reel.paper}
              />
            ))}
          </SearchResultSection>
        )}

        {/* Podcasts List */}
        {filteredResults.podcasts.length > 0 && (
          <SearchResultSection
            title="Podcasts"
            icon={Headphones}
            count={filteredResults.podcasts.length}
            layout="list"
            onSeeAll={() => setActiveFilter("podcasts")}
          >
            {filteredResults.podcasts.slice(0, 5).map((podcast) => (
              <SearchPodcastCard
                key={podcast.id}
                id={podcast.id}
                title={podcast.title}
                description={podcast.description}
                duration={podcast.duration || undefined}
                // audioUrl={podcast.audio_url} // Not supported by component currently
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
            onSeeAll={() => setActiveFilter("users")}
          >
            {filteredResults.users.slice(0, 5).map((user) => (
              <SearchUserCard
                key={user.id}
                id={user.id}
                username={user.username}
                fullName={user.full_name || undefined}
                bio={user.bio || undefined}
                profilePic={user.profile_pic || undefined}
                affiliation={user.affiliation || undefined}
                researchInterests={
                  Array.isArray(user.research_interests)
                    ? user.research_interests.join(", ")
                    : user.research_interests || undefined
                }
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
            onSeeAll={() => setActiveFilter("communities")}
          >
            {filteredResults.communities.slice(0, 5).map((community) => (
              <SearchCommunityCard
                key={community.id}
                id={community.id}
                name={community.name}
                displayName={community.display_name}
                description={community.description}
                iconUrl={community.icon_url || undefined}
                memberCount={community.member_count}
                researchField={community.research_field || undefined}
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
            onSeeAll={() => setActiveFilter("discussions")}
          >
            {filteredResults.discussions.slice(0, 5).map((discussion) => (
              <SearchDiscussionCard
                key={discussion.id}
                id={discussion.id}
                title={discussion.title}
                content={discussion.content}
                upvotes={discussion.upvotes}
                downvotes={discussion.downvotes}
                views={discussion.views || 0}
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

  // Render labs content (when not searching)
  const renderForYouContent = () => {
    if (loadingLabs) {
      return (
        <div className="flex flex-col items-center justify-center py-20 text-neutral-400">
          <Loader2 className="w-8 h-8 animate-spin mb-4" />
          <p className="text-sm">Loading labs...</p>
        </div>
      );
    }

    return (
      <div>
        {/* Page Heading */}
        <div className="px-4 pt-2 pb-4">
          <h1 className="text-2xl font-bold text-white">
            Search or Explore by Lab
          </h1>
          <p className="text-sm text-neutral-400 mt-1">
            Discover research from leading labs
          </p>
        </div>

        {/* Labs Section */}
        {labs && labs.length > 0 ? (
          <SearchResultSection
            title="Labs"
            icon={FlaskConical}
            count={labs.length}
            layout="list"
          >
            {labs.map((lab) => (
              <LabListItem
                key={lab.id}
                name={lab.name}
                code={lab.code}
                field={lab.field_of_study}
                description={lab.description || ""}
                imageUrl={lab.image_url || ""}
              />
            ))}
          </SearchResultSection>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-neutral-400">
            <FlaskConical className="w-12 h-12 mb-4 text-neutral-600" />
            <p className="text-base font-medium mb-1">No labs available</p>
            <p className="text-sm text-neutral-500">Check back later</p>
          </div>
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
            {fetchingSearch && activeFilter === "all" && (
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

                  // Count for this filter (only for "All" view preview counts)
                  let count = 0;
                  if (activeFilter === "all" && searchResults) {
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
                      {activeFilter === "all" && count > 0 && null}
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
              key={
                activeFilter === "all"
                  ? "search-results"
                  : `category-${activeFilter}`
              }
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              {activeFilter === "all" ? (
                renderAllResults()
              ) : (
                <CategorySearchResults
                  query={debouncedQuery}
                  category={activeFilter}
                />
              )}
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
