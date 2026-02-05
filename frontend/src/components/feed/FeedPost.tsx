"use client";

import { toast } from "sonner";
import { useState, useCallback, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Heart, Send, ExternalLink, Film, Headphones } from "lucide-react";
import { cn } from "@/lib/utils";
import { api, CarouselSlide } from "@/lib/api";
import { motion, AnimatePresence } from "framer-motion";
import { Carousel } from "@/components/Carousel";

// Extract arxiv ID from various arxiv URL formats
function extractArxivId(url: string): string | null {
  if (!url) return null;
  const match = url.match(/arxiv\.org\/(?:abs|pdf)\/([\.\w]+)/);
  return match ? match[1].replace(".pdf", "") : null;
}

interface FeedPostProps {
  postId: number;
  author: {
    name: string;
    avatar?: string | null;
    lab: string;
    labCode?: string | null;
    labLogo?: string | null;
  };
  title: string;
  description: string;
  images?: string[];
  slides?: CarouselSlide[] | string | null;
  likes: number;
  comments: number;
  tags?: string[];
  paperUrl?: string | null;
  attractiveAbstract?: string | null;
  isDetailView?: boolean;
  onViewMarked?: () => void;
  relatedReelId?: number | null;
  relatedPodcastId?: number | null;
}

export function FeedPost({
  postId,
  author,
  description,
  images = [],
  slides,
  likes: initialLikes,
  paperUrl,
  isDetailView = false,
  onViewMarked,
  relatedReelId,
  relatedPodcastId,
}: FeedPostProps) {
  const router = useRouter();
  const [likesCount, setLikesCount] = useState(initialLikes);
  const [isLiked, setIsLiked] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  // Track visibility for lazy loading high resolution images
  const [isInView, setIsInView] = useState(isDetailView);
  const postRef = useRef<HTMLElement>(null);

  // Double-tap like animation state
  const [showHeartOverlay, setShowHeartOverlay] = useState(false);

  // Touch double-tap detection for mobile
  const lastTapRef = useRef<number>(0);
  const touchStartX = useRef<number>(0);
  const touchStartY = useRef<number>(0);
  const touchMoved = useRef<boolean>(false);

  // Intersection Observer for visibility detection
  useEffect(() => {
    // If detail view, always prioritize
    if (isDetailView) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setIsInView(true);
        }
      },
      {
        threshold: 0.1, // Trigger when 10% visible
        rootMargin: "50% 0px", // Pre-fetch when within 50% of viewport height
      },
    );

    if (postRef.current) {
      observer.observe(postRef.current);
    }

    return () => {
      observer.disconnect();
    };
  }, [isDetailView]);

  // Fetch initial like status and actual like count when component mounts
  useEffect(() => {
    const fetchLikeStatus = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) {
          // Not authenticated, default to not liked
          return;
        }

        // Check if current user has liked this post
        const { liked } = await api.checkPostLiked(postId);
        setIsLiked(liked);
      } catch {
        // If unauthorized or any error, assume not liked
        console.log("Like status check skipped (not authenticated)");
      }
    };

    fetchLikeStatus();
  }, [postId]);

  // Parse carousel slides if provided as JSON string
  const parsedSlides: CarouselSlide[] | null = (() => {
    if (!slides) return null;
    if (typeof slides === "string") {
      try {
        return JSON.parse(slides);
      } catch {
        return null;
      }
    }
    return Array.isArray(slides) ? slides : null;
  })();

  // Determine if we should show carousel or simple images
  const hasCarousel = parsedSlides && parsedSlides.length > 0;
  const hasImages = images && images.length > 0;

  const handleLike = useCallback(async () => {
    // Check if user is authenticated
    const token = localStorage.getItem("token");
    if (!token) {
      // Redirect to login or show message
      if (typeof window !== "undefined") {
        alert("Please log in to like posts");
        router.push("/auth");
      }
      return;
    }

    const newLiked = !isLiked;
    const oldLiked = isLiked;
    const oldCount = likesCount;

    // Optimistic update
    setIsLiked(newLiked);
    setLikesCount((prev) => (newLiked ? prev + 1 : prev - 1));

    try {
      let response;
      if (newLiked) {
        response = await api.likePost(postId);
        // Mark post as viewed when user interacts with it
        api.feed.markPostViewed(postId).catch(() => {});
        onViewMarked?.();
      } else {
        response = await api.unlikePost(postId);
      }

      // Update with actual count from server
      if (response.success) {
        setLikesCount(response.like_count);
        setIsLiked(response.user_liked);
      }
    } catch (err: unknown) {
      const error = err as Error;
      // Revert on error
      console.error("Like action failed:", error);
      setIsLiked(oldLiked);
      setLikesCount(oldCount);

      // If unauthorized, prompt login
      if (error.message?.includes("Unauthorized")) {
        alert("Please log in to like posts");
        if (typeof window !== "undefined") {
          router.push("/auth");
        }
      }
    }
  }, [isLiked, postId, likesCount, onViewMarked, router]);

  const handleDoubleTap = useCallback(() => {
    if (!isLiked) handleLike();
    setShowHeartOverlay(true);
    setTimeout(() => setShowHeartOverlay(false), 800);
  }, [isLiked, handleLike]);

  // Track touch start position
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStartX.current = touch.clientX;
    touchStartY.current = touch.clientY;
    touchMoved.current = false;
  }, []);

  // Track if touch moved (swipe gesture)
  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!touchMoved.current) {
      const touch = e.touches[0];
      const deltaX = Math.abs(touch.clientX - touchStartX.current);
      const deltaY = Math.abs(touch.clientY - touchStartY.current);

      // If horizontal movement is significant (more than 10px), mark as moved
      // This prevents double-tap from triggering during carousel swipes
      if (deltaX > 10 || deltaY > 10) {
        touchMoved.current = true;
      }
    }
  }, []);

  // Touch handler for mobile double-tap
  const handleTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      // Don't trigger double-tap if user was swiping
      if (touchMoved.current) {
        touchMoved.current = false;
        return;
      }

      const now = Date.now();
      const DOUBLE_TAP_DELAY = 300; // ms

      if (now - lastTapRef.current < DOUBLE_TAP_DELAY) {
        // Double tap detected
        e.preventDefault();
        handleDoubleTap();
        lastTapRef.current = 0; // Reset
      } else {
        lastTapRef.current = now;
      }
    },
    [handleDoubleTap],
  );

  const handleShare = useCallback(async () => {
    // Mark post as viewed when user shares it
    api.feed.markPostViewed(postId).catch(() => {});
    onViewMarked?.();

    // Get base path from current URL (e.g., /re.search from /re.search/post/123)
    const pathMatch = window.location.pathname.match(/^(\/[^/]+)/);
    const basePath = pathMatch ? pathMatch[1] : "";
    const shareUrl = `${window.location.origin}${basePath}/post/${postId}`;

    // Helper function to copy using legacy method (works without HTTPS)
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
      } catch {
        document.body.removeChild(textArea);
        return false;
      }
    };

    // Try Web Share API first (for native share sheet on mobile - requires HTTPS)
    if (navigator.share) {
      try {
        await navigator.share({ url: shareUrl });
        return;
      } catch (error: unknown) {
        if ((error as Error)?.name === "AbortError") return; // User cancelled
        // Fall through to clipboard
      }
    }

    // Try modern clipboard API
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Link copied to clipboard");
      return;
    } catch {
      // Fall through to legacy method
    }

    // Legacy clipboard method (fallback)
    if (copyToClipboardLegacy(shareUrl)) {
      toast.success("Link copied to clipboard");
    }
  }, [postId, onViewMarked]);

  const handleOpenPaper = useCallback(() => {
    // Mark post as viewed when user opens the paper
    api.feed.markPostViewed(postId).catch(() => {});
    onViewMarked?.();

    if (paperUrl) {
      const arxivId = extractArxivId(paperUrl);
      if (arxivId) {
        router.push(`/paper/${arxivId}`);
      } else {
        window.open(paperUrl, "_blank", "noopener,noreferrer");
      }
    }
  }, [paperUrl, router, postId, onViewMarked]);

  return (
    <article
      ref={postRef}
      className={cn("bg-black", !isDetailView && "border-b border-white/10")}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3">
        <Link
          href={`/labs/${author.labCode || author.lab}`}
          className="flex items-center gap-3 hover:opacity-80 transition-opacity"
        >
          {/* Avatar with gradient ring */}
          <div className="relative">
            <div className="w-9 h-9 rounded-full overflow-hidden border border-white/10 bg-black">
              <Image
                src={
                  author.labLogo ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(author.lab)}&background=random&color=fff`
                }
                alt={author.lab}
                width={36}
                height={36}
                className="w-full h-full object-cover"
                unoptimized
              />
            </div>
          </div>
          <div className="flex flex-col">
            <span className="text-[14px] font-semibold text-white leading-tight">
              {author.lab}
            </span>
            {author.labCode && (
              <span className="text-[12px] text-white/50 leading-tight">
                {author.labCode}
              </span>
            )}
          </div>
        </Link>
      </div>

      {/* Media Content */}
      <div
        className="relative w-full bg-black"
        onDoubleClick={handleDoubleTap}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {hasCarousel ? (
          <Carousel
            slides={parsedSlides!}
            showIndicators={true}
            priority={isInView} // Eager load if in view (within margin)
          />
        ) : hasImages ? (
          <div className="relative w-full aspect-square bg-neutral-900">
            {isInView && (
              <Image
                src={images[0]}
                alt="Post Content"
                fill
                className="object-cover"
                unoptimized
              />
            )}
          </div>
        ) : (
          <div className="w-full aspect-square bg-neutral-900 flex items-center justify-center">
            <p className="text-white/40 text-sm">No image available</p>
          </div>
        )}

        {/* Heart Overlay Animation */}
        <AnimatePresence>
          {showHeartOverlay && (
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{
                type: "spring",
                stiffness: 400,
                damping: 15,
              }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none z-50"
            >
              <Heart className="w-28 h-28 fill-white text-white drop-shadow-[0_0_40px_rgba(255,255,255,0.5)]" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Action Bar */}
      <div className="flex items-center justify-between px-4 pt-3 pb-2">
        <div className="flex items-center gap-5">
          {/* Like Button */}
          <motion.button
            onClick={handleLike}
            whileTap={{ scale: 0.8 }}
            className="relative"
          >
            <AnimatePresence mode="wait">
              {isLiked ? (
                <motion.div
                  key="liked"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 15 }}
                >
                  <Heart className="w-7 h-7 fill-red-500 text-red-500" />
                </motion.div>
              ) : (
                <motion.div
                  key="unliked"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                >
                  <Heart className="w-7 h-7 text-white" strokeWidth={1.5} />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.button>

          {/* Share Button */}
          <motion.button onClick={handleShare} whileTap={{ scale: 0.8 }}>
            <Send className="w-6 h-6 text-white -rotate-12" strokeWidth={1.5} />
          </motion.button>
        </div>

        {/* Open Paper Button */}
        <div className="flex items-center gap-4">
          {/* Related Content Buttons */}
          <div className="flex items-center gap-4">
            {relatedReelId && (
              <Link href={`/reels?id=${relatedReelId}`}>
                <motion.button
                  whileTap={{ scale: 0.8 }}
                  className="flex items-center justify-center"
                >
                  <Film className="w-6 h-6 text-white" strokeWidth={1.5} />
                </motion.button>
              </Link>
            )}
            {relatedPodcastId && (
              <Link href={`/podcasts?id=${relatedPodcastId}`}>
                <motion.button
                  whileTap={{ scale: 0.8 }}
                  className="flex items-center justify-center"
                >
                  <Headphones
                    className="w-6 h-6 text-white"
                    strokeWidth={1.5}
                  />
                </motion.button>
              </Link>
            )}
          </div>

          {paperUrl && (
            <motion.button
              onClick={handleOpenPaper}
              whileTap={{ scale: 0.8 }}
              className="flex items-center gap-1"
            >
              <ExternalLink className="w-6 h-6 text-white" strokeWidth={1.5} />
            </motion.button>
          )}
        </div>
      </div>

      {/* Likes Count */}
      <div className="px-4 pb-1">
        <motion.span
          className="text-[14px] font-semibold text-white"
          key={likesCount}
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {likesCount.toLocaleString()} {likesCount === 1 ? "like" : "likes"}
        </motion.span>
      </div>

      {/* Caption */}
      <div className="px-4 pb-3">
        <div className="text-[14px] text-white leading-[1.4]">
          <span className={cn(!isExpanded && "line-clamp-3")}>
            {description}
          </span>
        </div>
        {!isExpanded && description.length > 150 && (
          <button
            onClick={() => setIsExpanded(true)}
            className="text-white/50 text-[14px] mt-0.5"
          >
            more
          </button>
        )}

        {isExpanded && description.length > 150 && (
          <button
            onClick={() => setIsExpanded(false)}
            className="text-white/50 text-[14px] mt-0.5"
          >
            less
          </button>
        )}
      </div>

      {/* Timestamp */}
      {/* <div className="px-4 pb-4">
        <span className="text-[11px] text-white/40 uppercase tracking-wide">
          2 hours ago
        </span>
      </div> */}
    </article>
  );
}
