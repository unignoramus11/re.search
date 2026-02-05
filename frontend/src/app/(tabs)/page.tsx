"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { FeedPost } from "@/components/feed/FeedPost";
import { Stories } from "@/components/feed/Stories";
import { Header } from "@/components/Header";
import { useEffect, useRef, useCallback, useState } from "react";
import { Loader2 } from "lucide-react";

export default function FeedPage() {
  const [viewedPosts, setViewedPosts] = useState<Set<number>>(new Set());
  const [includeViewed, setIncludeViewed] = useState(false);

  const {
    data,
    isLoading,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["posts", includeViewed],
    queryFn: ({ pageParam = 0 }) => {
      // Load 1 post initially, then 5 at a time
      const offset = pageParam as number;
      const limit = offset === 0 ? 1 : 5;
      // Exclude already viewed posts, unless user wants to see them
      return api.feed.getPosts(limit, offset, !includeViewed);
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      // Determine what the limit was for this page to check if we should stop
      const isFirstPage = allPages.length === 1;
      const expectedLimit = isFirstPage ? 1 : 5;

      // If we got fewer items than requested, we're done
      if (lastPage.length < expectedLimit) return undefined;

      // Next offset is the total number of items fetched so far
      return allPages.reduce((total, page) => total + page.length, 0);
    },
    staleTime: 5 * 60 * 1000, // Keep data fresh for 5 minutes
    gcTime: 10 * 60 * 1000, // Keep in cache for 10 minutes
  });

  // Mark post as viewed after 5 seconds of visibility
  const markPostAsViewed = useCallback(
    (postId: number) => {
      if (viewedPosts.has(postId)) return;

      api.feed
        .markPostViewed(postId)
        .then(() => {
          setViewedPosts((prev) => new Set(prev).add(postId));
        })
        .catch((err) => {
          console.error("Failed to mark post as viewed:", err);
        });
    },
    [viewedPosts],
  );

  // Track post visibility
  const viewObserverRef = useRef<IntersectionObserver | null>(null);
  const viewTimersRef = useRef<Map<number, NodeJS.Timeout>>(new Map());

  useEffect(() => {
    viewObserverRef.current = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const postId = parseInt(
            entry.target.getAttribute("data-post-id") || "0",
          );
          if (!postId) return;

          if (entry.isIntersecting) {
            // Start timer to mark as viewed after 5 seconds
            const timer = setTimeout(() => {
              markPostAsViewed(postId);
            }, 5000);
            viewTimersRef.current.set(postId, timer);
          } else {
            // Clear timer if post leaves viewport
            const timer = viewTimersRef.current.get(postId);
            if (timer) {
              clearTimeout(timer);
              viewTimersRef.current.delete(postId);
            }
          }
        });
      },
      { threshold: 0.5 }, // Mark as viewed when 50% visible
    );

    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps
      const timers = viewTimersRef.current;
      viewObserverRef.current?.disconnect();
      timers.forEach((timer) => clearTimeout(timer));
    };
  }, [markPostAsViewed]);

  // Logic-based preemptive loading
  const observer = useRef<IntersectionObserver | null>(null);

  const lastPostElementRef = useCallback(
    (node: HTMLDivElement) => {
      if (isLoading || isFetchingNextPage) return;

      if (observer.current) observer.current.disconnect();

      observer.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && hasNextPage) {
          fetchNextPage();
        }
      });

      if (node) observer.current.observe(node);
    },
    [isLoading, isFetchingNextPage, hasNextPage, fetchNextPage],
  );

  // Flatten all pages into a single array of posts
  const posts = data?.pages.flatMap((page) => page) || [];

  return (
    <div className="flex flex-col min-h-full">
      <Header />

      <div className="flex-1">
        <Stories />

        {isLoading && (
          <div className="p-10 flex justify-center text-ig-secondary">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        )}

        {error && (
          <div className="p-10 text-center text-ig-red">
            Failed to load feed.
          </div>
        )}

        {!isLoading && !error && posts.length === 0 && (
          <div className="p-10 text-center text-ig-secondary flex flex-col items-center">
            <p className="text-lg mb-2">
              {includeViewed ? "No posts found" : "You're all caught up"}
            </p>
            <p className="text-sm mb-6">
              {includeViewed
                ? "Check back later for new research updates!"
                : "No new posts to show right now."}
            </p>
            {!includeViewed && (
              <button
                onClick={() => setIncludeViewed(true)}
                className="px-6 py-2 bg-white text-black rounded-lg font-medium hover:bg-gray-200 transition-colors"
              >
                See old posts
              </button>
            )}
          </div>
        )}

        {posts.length > 0 && (
          <div className="py-2">
            {posts.map(
              (
                post: {
                  id: number;
                  slides?: string;
                  image_url?: string;
                  paper?: {
                    categories?: string;
                    lab?: { field_of_study?: string };
                  };
                  author?: {
                    username?: string;
                    full_name?: string;
                    profile_pic?: string;
                  };
                  description?: string;
                  like_count?: number;
                },
                index: number,
              ) => {
                const isSentinel = index === Math.max(0, posts.length - 2);

                // Adapter to convert API response to FeedPost props
                let images: string[] = [];
                try {
                  if (post.slides && typeof post.slides === "string") {
                    const slidesData = JSON.parse(post.slides);
                    images = slidesData.map(
                      (slide: { image_url?: string }) => slide.image_url || "",
                    );
                  } else if (post.image_url) {
                    images = [post.image_url];
                  } else {
                    images = [
                      "https://images.unsplash.com/photo-1677442136019-21780ecad995?w=800&h=600&fit=crop",
                    ];
                  }
                } catch {
                  images = post.image_url
                    ? [post.image_url]
                    : [
                        "https://images.unsplash.com/photo-1677442136019-21780ecad995?w=800&h=600&fit=crop",
                      ];
                }

                let tags = ["Research"];
                try {
                  if (
                    post.paper?.categories &&
                    typeof post.paper.categories === "string"
                  ) {
                    const cats = JSON.parse(post.paper.categories);
                    tags = cats.slice(0, 3);
                  } else if (post.paper?.lab?.field_of_study) {
                    tags = [post.paper.lab.field_of_study];
                  }
                } catch {
                  if (post.paper?.lab?.field_of_study) {
                    tags = [post.paper.lab.field_of_study];
                  }
                }

                return (
                  <div
                    key={post.id}
                    data-post-id={post.id}
                    ref={(node) => {
                      if (node && viewObserverRef.current) {
                        viewObserverRef.current.observe(node);
                      }
                      if (isSentinel)
                        lastPostElementRef(node as HTMLDivElement);
                    }}
                  >
                    <FeedPost
                      postId={post.id}
                      author={{
                        name: post.author?.username || "Researcher",
                        avatar: post.author?.profile_pic,
                        lab: post.paper?.lab?.name || "IIIT Lab",
                        labCode: post.paper?.lab?.code,
                        labLogo: post.paper?.lab?.image_url,
                      }}
                      title={post.paper?.title || "Update"}
                      description={post.content}
                      images={images}
                      slides={post.slides}
                      likes={post.like_count || 0}
                      comments={post.comments?.length || 0}
                      tags={tags}
                      paperUrl={post.paper?.url}
                      onViewMarked={() => markPostAsViewed(post.id)}
                    />
                  </div>
                );
              },
            )}
          </div>
        )}

        {/* Loading indicator at bottom for fallback */}
        {isFetchingNextPage && (
          <div className="py-8 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-neutral-500" />
          </div>
        )}
      </div>
    </div>
  );
}
