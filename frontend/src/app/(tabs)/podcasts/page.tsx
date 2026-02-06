"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Headphones,
  ExternalLink,
  Loader2,
  List,
  Hand,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import { api, Podcast } from "@/lib/api";
import { PodcastPlayer } from "@/components/podcasts/PodcastPlayer";
import { PodcastInfoSlide } from "@/components/podcasts/PodcastInfoSlide";
import { PodcastQueue } from "@/components/podcasts/PodcastQueue";
import { motion, AnimatePresence, PanInfo } from "framer-motion";
import { ShootingStars } from "@/components/ui/shooting-stars";
import { StarsBackground } from "@/components/ui/stars-background";

// Extract arxiv ID from various arxiv URL formats
function extractArxivId(url: string): string | null {
  if (!url) return null;
  const match = url.match(/arxiv\.org\/(?:abs|pdf)\/([\.\w]+)/);
  return match ? match[1].replace(".pdf", "") : null;
}

export default function PodcastsPage() {
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [queue, setQueue] = useState<Podcast[]>([]);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isTranscriptOpen, setIsTranscriptOpen] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  // Fetch all podcasts
  const searchParams = useSearchParams();
  const initialPodcastId = searchParams.get("id");

  // Fetch all podcasts
  const {
    data: podcastsData,
    isLoading,
    error,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["podcasts"],
    queryFn: ({ pageParam = 0 }) => {
      const limit = 20;
      return api.podcasts.getAll("", limit, pageParam as number);
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const limit = 20;
      if (lastPage.length < limit) return undefined;
      return allPages.length * limit;
    },
  });

  const podcasts = useMemo(
    () => podcastsData?.pages.flat() || [],
    [podcastsData],
  );

  // Initialize queue when podcasts load
  useEffect(() => {
    if (podcasts && podcasts.length > 0) {
      // Only update if the length has changed to avoid infinite loops/lint errors
      if (queue.length !== podcasts.length) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setQueue(podcasts);
      }

      // If we have an initial ID and haven't set the index yet (or it's 0), try to find it
      if (initialPodcastId) {
        const index = podcasts.findIndex(
          (p) => p.id === Number(initialPodcastId),
        );
        if (index !== -1) {
          setCurrentIndex(index);
        }
      }
    }
  }, [podcasts, initialPodcastId, queue.length]);

  // Check for first-time visit
  useEffect(() => {
    const hasSeenTutorial = localStorage.getItem("has_seen_podcasts_tutorial");
    if (!hasSeenTutorial && !isLoading && podcasts && podcasts.length > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShowTutorial(true);
    }
  }, [isLoading, podcasts]);

  const dismissTutorial = () => {
    setShowTutorial(false);
    localStorage.setItem("has_seen_podcasts_tutorial", "true");
  };

  const currentPodcast = queue[currentIndex];

  const handleNext = () => {
    if (currentIndex < queue.length - 1) {
      setCurrentIndex((prev) => prev + 1);

      // Pre-fetch next page when nearing the end
      if (
        currentIndex >= queue.length - 5 &&
        hasNextPage &&
        !isFetchingNextPage
      ) {
        fetchNextPage();
      }
    } else {
      // Cycle back to start
      setCurrentIndex(0);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    } else {
      // Cycle to end
      setCurrentIndex(queue.length - 1);
    }
  };

  const handleDragEnd = (
    event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    if (showTutorial) {
      dismissTutorial();
    }

    const swipeThresholdX = 50;
    const swipeThresholdY = 50;

    // Prioritize horizontal swipe if it's more significant
    if (Math.abs(info.offset.x) > Math.abs(info.offset.y)) {
      if (info.offset.x < -swipeThresholdX) {
        handleNext();
      } else if (info.offset.x > swipeThresholdX) {
        handlePrev();
      }
    } else {
      // Vertical swipe: up opens transcript, down opens queue
      if (info.offset.y < -swipeThresholdY) {
        setIsTranscriptOpen(true);
      } else if (info.offset.y > swipeThresholdY) {
        setIsQueueOpen(true);
      }
    }
  };

  const handleSeekTo = (time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time;
    }
  };

  const handleQueueReorder = (newQueue: Podcast[]) => {
    setQueue(newQueue);
    // Adjust currentIndex if necessary to keep playing the same song, or just let it stay at index
    // Simpler approach: If playing, keep playing current ID
    const currentId = currentPodcast?.id;
    const newIndex = newQueue.findIndex((p) => p.id === currentId);
    if (newIndex !== -1) {
      setCurrentIndex(newIndex);
    } else {
      setCurrentIndex(0);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center bg-black">
        <Loader2 className="w-8 h-8 animate-spin text-ig-secondary" />
      </div>
    );
  }

  if (error || !queue || queue.length === 0) {
    return (
      <div className="flex h-full items-center justify-center bg-black text-white/50 flex-col gap-4">
        <Headphones className="w-12 h-12" />
        <p>No podcasts available.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-neutral-950 text-white overflow-hidden relative">
      <div className="absolute inset-0 z-0">
        <ShootingStars />
        <StarsBackground />
      </div>

      {/* Header */}
      <div className="px-4 py-4 flex items-center justify-between bg-linear-to-b from-black/80 to-transparent z-50 absolute top-0 left-0 right-0">
        <button
          onClick={() => setIsQueueOpen(true)}
          className="p-2 -ml-2 text-white/70 hover:text-white"
        >
          <List className="w-6 h-6" />
        </button>

        <span className="text-xs font-bold tracking-widest text-white/50 uppercase">
          Podcast
        </span>

        {currentPodcast?.paper_url ? (
          <button
            onClick={() => {
              const arxivId = extractArxivId(currentPodcast.paper_url || "");
              if (arxivId) {
                router.push(`/paper/${arxivId}`);
              } else {
                window.open(
                  currentPodcast.paper_url || "",
                  "_blank",
                  "noopener,noreferrer",
                );
              }
            }}
            className="p-2 -mr-2 text-white/70 hover:text-white"
          >
            <ExternalLink className="w-6 h-6" />
          </button>
        ) : (
          <div className="w-10" />
        )}
      </div>

      {/* Tutorial Overlay */}
      <AnimatePresence>
        {showTutorial && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={dismissTutorial}
            className="absolute inset-0 z-60 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-8 text-center cursor-pointer touch-none"
          >
            <motion.div
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              transition={{
                repeat: Infinity,
                duration: 1.5,
                repeatType: "reverse",
              }}
              className="mb-12"
            >
              <Hand className="w-16 h-16 text-white rotate-12" />
            </motion.div>

            <h2 className="text-2xl font-bold text-white mb-8">Gestures</h2>

            <div className="relative w-64 h-64 mb-12">
              {/* Up */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1">
                <ArrowUp className="w-8 h-8 text-ig-primary" />
                <span className="text-xs font-bold text-white/90">
                  TRANSCRIPT
                </span>
              </div>

              {/* Left */}
              <div className="absolute top-1/2 left-0 -translate-y-1/2 flex flex-col items-center gap-1">
                <ArrowLeft className="w-8 h-8 text-ig-secondary" />
                <span className="text-xs font-bold text-white/90">NEXT</span>
              </div>

              {/* Right */}
              <div className="absolute top-1/2 right-0 -translate-y-1/2 flex flex-col items-center gap-1">
                <ArrowRight className="w-8 h-8 text-ig-secondary" />
                <span className="text-xs font-bold text-white/90">PREV</span>
              </div>

              {/* Down */}
              <div className="absolute bottom-0 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1">
                <ArrowDown className="w-8 h-8 text-ig-primary" />
                <span className="text-xs font-bold text-white/90">QUEUE</span>
              </div>

              {/* Center Decoration (Optional) */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 bg-white/10 rounded-full blur-xl" />
            </div>

            <p className="text-white/60 text-sm animate-pulse">
              Tap anywhere to start
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content (Swiper) */}
      <div className="flex-1 flex flex-col relative z-10 mb-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentPodcast.id}
            className="flex-1 flex items-center justify-center w-full absolute inset-0 pb-32 pt-16 touch-pan-none" // Padding for header/footer
            drag
            dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
            dragElastic={0.2}
            onDragEnd={handleDragEnd}
            initial={{ opacity: 0, scale: 0.9, x: 20 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.9, x: -20 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
          >
            <PodcastInfoSlide
              title={currentPodcast.title}
              description={currentPodcast.description}
            />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom Controls */}
      <div className="z-30 absolute bottom-[calc(2rem+env(safe-area-inset-bottom))] left-0 right-0 px-4 flex justify-center w-full pointer-events-none">
        <div className="w-full max-w-2xl pointer-events-auto">
          <PodcastPlayer
            id={currentPodcast.id}
            title={currentPodcast.title}
            audioUrl={
              currentPodcast.audio_url
                ? currentPodcast.audio_url.startsWith("http")
                  ? currentPodcast.audio_url
                  : `${process.env.NEXT_PUBLIC_BASE_PATH || ""}${currentPodcast.audio_url}`
                : undefined
            }
            transcript={currentPodcast.transcript_json || undefined}
            duration={currentPodcast.duration ?? undefined}
            isPlaying={isPlaying}
            onPlayPause={() => setIsPlaying(!isPlaying)}
            onTimeUpdate={() => {}}
            onEnded={handleNext}
            onNext={handleNext}
            onPrev={handlePrev}
            isTranscriptOpen={isTranscriptOpen}
            onTranscriptOpenChange={setIsTranscriptOpen}
            onSeekTo={handleSeekTo}
            audioRef={audioRef}
          />
        </div>
      </div>

      <PodcastQueue
        open={isQueueOpen}
        onOpenChange={setIsQueueOpen}
        queue={queue}
        currentPodcastId={currentPodcast.id}
        onReorder={handleQueueReorder}
        onSelect={(podcast) => {
          const index = queue.findIndex((p) => p.id === podcast.id);
          if (index !== -1) setCurrentIndex(index);
        }}
      />
    </div>
  );
}
