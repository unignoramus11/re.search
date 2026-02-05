"use client";

import Image from "next/image";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, PanInfo } from "framer-motion";
import { X, ChevronUp, FileText } from "lucide-react";

// Extract arxiv ID from various arxiv URL formats
function extractArxivId(url: string): string | null {
  if (!url) return null;
  const match = url.match(/arxiv\.org\/(?:abs|pdf)\/([\.\w]+)/);
  return match ? match[1].replace(".pdf", "") : null;
}

interface Story {
  id: number;
  lab_name: string;
  lab_image: string;
  story_image: string;
  title: string;
  paper_url: string;
  result?: string;
  insight?: string;
}

interface StoryViewerProps {
  stories: Story[];
  initialIndex: number;
  onClose: () => void;
}

const STORY_DURATION = 5000; // 5 seconds per story

export function StoryViewer({
  stories,
  initialIndex,
  onClose,
}: StoryViewerProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const router = useRouter();

  const goToLabPage = () => {
    router.push(`/labs/${encodeURIComponent(currentStory.lab_name)}`);
  };

  const handleNext = useCallback(() => {
    if (currentIndex < stories.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setProgress(0);
    } else {
      onClose();
    }
  }, [currentIndex, stories.length, onClose]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      setProgress(0);
    } else {
      setProgress(0);
    }
  }, [currentIndex]);

  const openPaper = useCallback(() => {
    setIsPaused(true); // Keep paused
    const paperUrl = stories[currentIndex].paper_url;
    const arxivId = extractArxivId(paperUrl);
    if (arxivId) {
      router.push(`/paper/${arxivId}`);
    } else {
      window.open(paperUrl, "_blank");
    }
  }, [stories, currentIndex, router]);

  // setProgress(0) moved to handleNext/handlePrev to avoid cascading renders

  useEffect(() => {
    if (isPaused) return;

    const interval = 100; // Update every 100ms
    const step = 100 / (STORY_DURATION / interval);

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          handleNext();
          return 0;
        }
        return prev + step;
      });
    }, interval);

    return () => clearInterval(timer);
  }, [currentIndex, isPaused, handleNext]);

  const handlePanEnd = (
    event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    setIsPaused(false);
    const { offset, velocity } = info;
    const swipeThreshold = 50;
    const velocityThreshold = 500;

    // Determine if this is primarily a horizontal or vertical swipe
    const isHorizontal = Math.abs(offset.x) > Math.abs(offset.y);

    if (isHorizontal) {
      // Swipe Left (Negative X) - Next Story
      if (offset.x < -swipeThreshold || velocity.x < -velocityThreshold) {
        handleNext();
      }
      // Swipe Right (Positive X) - Prev Story
      else if (offset.x > swipeThreshold || velocity.x > velocityThreshold) {
        handlePrev();
      }
    } else {
      // Swipe Up (Negative Y) - Read Paper
      if (offset.y < -swipeThreshold || velocity.y < -velocityThreshold) {
        openPaper();
      }
      // Swipe Down (Positive Y) - Close
      else if (offset.y > swipeThreshold || velocity.y > velocityThreshold) {
        onClose();
      }
    }
  };

  /* Existing handleTap function remains the same */
  const handleTap = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    setIsPaused(false);
    const width = window.innerWidth;
    const x = info.point.x;

    // Left 50% = user wants to go back
    if (x < width / 2) {
      handlePrev();
    } else {
      handleNext();
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case "ArrowLeft":
          handlePrev();
          break;
        case "ArrowRight":
          handleNext();
          break;
        case "ArrowUp":
          openPaper();
          break;
        case "ArrowDown":
          onClose();
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handlePrev, handleNext, openPaper, onClose]);

  const currentStory = stories[currentIndex];

  return (
    <div className="fixed inset-0 z-100 bg-black flex items-center justify-center">
      {/* Background blur/dim */}
      <div
        className="absolute inset-0 bg-cover bg-center opacity-30 blur-2xl transform scale-125"
        style={{ backgroundImage: `url(${currentStory.story_image})` }}
      />

      {/* Main Story Container - using motion.div for gestures */}
      <motion.div
        className="relative w-full max-w-md h-full md:h-[90vh] md:rounded-xl overflow-hidden bg-black shadow-2xl flex flex-col"
        style={{ touchAction: "none" }}
        onPanStart={() => setIsPaused(true)}
        onPanEnd={handlePanEnd}
        onTapStart={() => setIsPaused(true)}
        onTapCancel={() => setIsPaused(false)}
        onTap={handleTap}
      >
        {/* Dark overlay gradient for top 10% - ensures visibility on white images */}
        <div className="absolute top-0 left-0 right-0 h-[10%] bg-linear-to-b from-black/60 via-black/40 to-transparent z-10 pointer-events-none" />

        {/* Top Progress Bars */}
        <div className="absolute top-4 left-2 right-2 flex gap-1 z-20 pointer-events-none">
          {stories.map((_, idx) => (
            <div
              key={idx}
              className="h-0.5 flex-1 bg-white/30 rounded-full overflow-hidden"
            >
              <div
                className="h-full bg-white transition-all duration-100 ease-linear"
                style={{
                  width:
                    idx < currentIndex
                      ? "100%"
                      : idx === currentIndex
                        ? `${progress}%`
                        : "0%",
                }}
              />
            </div>
          ))}
        </div>

        {/* Header (Lab info) - Clickable to go to lab page */}
        <div className="absolute top-8 left-4 right-4 flex items-center justify-between z-20 text-white">
          <button
            onClick={(e) => {
              e.stopPropagation();
              goToLabPage();
            }}
            className="flex items-center gap-2 hover:opacity-80 transition-opacity"
          >
            <Image
              src={currentStory.lab_image}
              alt={currentStory.lab_name}
              className="w-8 h-8 rounded-full border border-white/50"
              width={32}
              height={32}
              unoptimized
            />
            <span className="font-semibold text-sm">
              {currentStory.lab_name}
            </span>
          </button>
        </div>

        {/* Close Button - NEEDS POINTER EVENTS */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="absolute top-8 right-4 p-1 hover:bg-white/10 rounded-full z-30 text-white"
        >
          <X className="w-6 h-6" />
        </button>

        {/* Main Content Layout */}
        <div className="flex flex-col h-full">
          {/* Square Slide Image at Top */}
          <div className="w-full shrink-0" style={{ aspectRatio: "1/1" }}>
            <Image
              src={currentStory.story_image}
              alt={currentStory.title}
              className="w-full h-full object-cover"
              width={400}
              height={400}
            />
          </div>

          {/* Content Below Image */}
          <div className="flex-1 flex flex-col px-4 pt-4 pb-6 relative overflow-hidden">
            {/* Paper Title */}
            <h2 className="text-white text-lg font-bold leading-snug mb-4 line-clamp-2">
              {currentStory.title}
            </h2>

            {/* Structured Content: Results & Insights */}
            <div className="flex-1 relative overflow-hidden space-y-4">
              {/* Results Section */}
              {currentStory.result && (
                <div className="space-y-1">
                  <span className="text-purple-400 text-xs font-semibold uppercase tracking-wider">
                    Results
                  </span>
                  <p className="text-white/90 text-sm leading-relaxed">
                    {currentStory.result}
                  </p>
                </div>
              )}

              {/* Insights Section */}
              {currentStory.insight && (
                <div className="space-y-1">
                  <span className="text-blue-400 text-xs font-semibold uppercase tracking-wider">
                    Key Insight
                  </span>
                  <p className="text-white/80 text-sm leading-relaxed">
                    {currentStory.insight}
                  </p>
                </div>
              )}

              {/* Fallback if no content */}
              {!currentStory.result && !currentStory.insight && (
                <p className="text-white/60 text-sm italic">
                  Swipe up to discover the full research findings...
                </p>
              )}

              {/* Fade out gradient at bottom of text */}
              <div className="absolute bottom-0 left-0 right-0 h-12 bg-linear-to-t from-black to-transparent pointer-events-none" />
            </div>

            {/* Read Paper Button - Fixed at bottom */}
            <div className="flex flex-col items-center gap-1 pt-3 shrink-0">
              <div className="flex items-center gap-1 animate-bounce">
                <ChevronUp className="w-5 h-5 text-white/70" />
              </div>
              <div className="bg-white text-black px-4 py-1.5 rounded-full font-bold text-sm flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Read Paper / Swipe Up
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
