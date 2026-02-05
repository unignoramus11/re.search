"use client";

import { useState, useEffect, useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import {
  Loader2,
  RefreshCcw,
  Hand,
  ArrowLeft,
  ArrowRight,
  MousePointer2,
  Timer,
} from "lucide-react";
import { api, Reel } from "@/lib/api";
import { SwipeableReel } from "@/components/reels/SwipeableReel";
import { AnimatePresence, motion } from "framer-motion";

export default function ReelsPage() {
  const searchParams = useSearchParams();
  const reelIdParam = searchParams.get("id");

  const {
    data,
    isLoading,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["reels"],
    queryFn: ({ pageParam = 0 }) =>
      api.reels
        .list("completed", 5, pageParam as number)
        .then((res) => res.reels),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length === 5 ? allPages.length * 5 : undefined,
    staleTime: 5 * 60 * 1000,
  });

  const reelsList = useMemo(() => data?.pages.flatMap((p) => p) || [], [data]);
  const [specificReel, setSpecificReel] = useState<Reel | null>(null);

  // Combine specific reel with list, avoiding duplicates
  const reels = useMemo(
    () =>
      specificReel
        ? [
            specificReel,
            ...reelsList.filter((r: Reel) => r.id !== specificReel.id),
          ]
        : reelsList,
    [specificReel, reelsList],
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [showTutorial, setShowTutorial] = useState(false);
  const [isMuted, setIsMuted] = useState(true); // Start muted by default
  const [initialIndexSet, setInitialIndexSet] = useState(false);
  const [isLoadingSpecific, setIsLoadingSpecific] = useState(false);

  // Handle deep link - fetch specific reel if needed
  useEffect(() => {
    if (!reelIdParam) return;

    const reelId = parseInt(reelIdParam, 10);

    // Check if we already have it in the loaded list
    const existingReel = reelsList.find((r: Reel) => r.id === reelId);
    if (existingReel) {
      if (!initialIndexSet) {
        const index = reelsList.findIndex((r: Reel) => r.id === reelId);
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCurrentIndex(index);

        setInitialIndexSet(true);
      }
    } else {
      // Not in list, need to fetch it
      setIsLoadingSpecific(true);
      api.reels
        .getById(reelId)
        .then((reel) => {
          setSpecificReel(reel);
          setCurrentIndex(0); // It will be prepended, so index 0
          setInitialIndexSet(true);
        })
        .catch((err) => {
          console.error("Failed to fetch shared reel:", err);
          // Fallback to normal behavior if fetch fails
          setInitialIndexSet(true);
        })
        .finally(() => setIsLoadingSpecific(false));
    }
  }, [reelIdParam, reelsList, initialIndexSet]); // Depend on list length so we re-check if list loads later

  // Check for first-time visit
  useEffect(() => {
    const hasSeenTutorial = localStorage.getItem("has_seen_reels_tutorial");
    if (!hasSeenTutorial && !isLoading && reels && reels.length > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShowTutorial(true);
    }
  }, [isLoading, reels]);

  const dismissTutorial = () => {
    setShowTutorial(false);
    localStorage.setItem("has_seen_reels_tutorial", "true");
  };

  const handleSwipe = (direction: "left" | "right") => {
    // If tutorial is open, close it on first swipe attempt interaction
    if (showTutorial) {
      dismissTutorial();
    }

    console.log(`Swiped ${direction} on reel ${currentIndex}`);
    // If right swipe, trigger like (mock)
    // if (direction === "right") api.reels.like(reels[currentIndex].id);

    // Pre-fetch next page if we're near the end
    // Use a larger buffer (3 items) to ensure seamless playback like TikTok
    if (
      currentIndex >= reels.length - 3 &&
      hasNextPage &&
      !isFetchingNextPage
    ) {
      console.log("Fetching next batch of reels...");
      fetchNextPage();
    }

    setTimeout(() => {
      setCurrentIndex((prev) => prev + 1);
    }, 200);
  };

  // End of feed
  if (currentIndex >= (reels?.length || 0)) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-ig-black text-center p-8 space-y-4">
        <div className="w-20 h-20 bg-ig-elevated rounded-full flex items-center justify-center mb-2">
          <span className="text-4xl">🎉</span>
        </div>
        <h2 className="text-xl font-bold text-white">
          You&apos;re all caught up!
        </h2>
        <p className="text-ig-secondary text-sm">
          No more reels to show right now.
        </p>
        <button
          onClick={() => {
            setCurrentIndex(0);
            refetch();
          }}
          className="flex items-center gap-2 px-6 py-3 bg-white text-black rounded-full font-bold hover:bg-gray-200 transition-colors"
        >
          <RefreshCcw className="w-4 h-4" />
          Start Over
        </button>
      </div>
    );
  }

  return (
    <div className="h-full bg-ig-black flex flex-col relative overflow-hidden">
      {/* Header */}
      <div className="absolute top-0 inset-x-0 z-20 p-4 pt-6 flex justify-center pointer-events-none">
        <h1 className="text-white font-bold drop-shadow-md text-lg opacity-80">
          Discover
        </h1>
      </div>

      {/* Tutorial Overlay */}
      <AnimatePresence>
        {showTutorial && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={dismissTutorial}
            className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-8 text-center cursor-pointer"
          >
            <motion.div
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              transition={{
                repeat: Infinity,
                duration: 1.5,
                repeatType: "reverse",
              }}
              className="mb-8"
            >
              <Hand className="w-16 h-16 text-white rotate-12" />
            </motion.div>

            <h2 className="text-2xl font-bold text-white mb-8">Gestures</h2>

            <div className="grid grid-cols-2 gap-x-12 gap-y-8 mb-12">
              <div className="flex flex-col items-center gap-2">
                <MousePointer2 className="w-8 h-8 text-white" />
                <span className="text-sm font-medium text-white/90">
                  Tap to Play/Pause
                </span>
              </div>

              <div className="flex flex-col items-center gap-2">
                <Timer className="w-8 h-8 text-white" />
                <span className="text-sm font-medium text-white/90">
                  Hold for 2x Speed
                </span>
              </div>

              <div className="flex flex-col items-center gap-2">
                <ArrowLeft className="w-8 h-8 text-ig-red" />
                <span className="text-sm font-bold text-ig-red">NOPE</span>
              </div>

              <div className="flex flex-col items-center gap-2">
                <ArrowRight className="w-8 h-8 text-green-500" />
                <span className="text-sm font-bold text-green-500">LIKE</span>
              </div>
            </div>

            <p className="text-white/60 text-sm animate-pulse">
              Tap anywhere to start
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Card Stack Container */}
      {/* Card Stack Container */}
      {/* Card Stack Container */}
      <div className="flex-1 relative w-full h-full overflow-hidden">
        <div className="relative w-full h-full">
          {isLoading || isLoadingSpecific ? (
            <div className="h-full flex items-center justify-center text-ig-secondary">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
          ) : (
            <>
              {/* Render Next Card (Preload) */}
              {reels && currentIndex + 1 < reels.length && (
                <SwipeableReel
                  key={reels[currentIndex + 1].id}
                  data={{
                    ...reels[currentIndex + 1],
                    caption: reels[currentIndex + 1].caption || undefined,
                  }}
                  onSwipe={() => {}}
                  isFront={false}
                  isMuted={isMuted}
                  onToggleMute={() => setIsMuted((prev) => !prev)}
                />
              )}

              {/* Render Active Card */}
              {reels && currentIndex < reels.length && (
                <SwipeableReel
                  key={reels[currentIndex].id}
                  data={{
                    ...reels[currentIndex],
                    caption: reels[currentIndex].caption || undefined,
                  }}
                  onSwipe={handleSwipe}
                  isFront={true}
                  isMuted={isMuted}
                  onToggleMute={() => setIsMuted((prev) => !prev)}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
