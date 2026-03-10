"use client";

import Image from "next/image";
import { toast } from "sonner";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  PanInfo,
  motion,
  useMotionValue,
  useTransform,
  useAnimation,
} from "framer-motion";
import { Volume2, VolumeX, Share2, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { api, Reel } from "@/lib/api";

// Extract arxiv ID from various arxiv URL formats
function extractArxivId(url: string): string | null {
  if (!url) return null;
  const match = url.match(/arxiv\.org\/(?:abs|pdf)\/([\.\w]+)/);
  return match ? match[1].replace(".pdf", "") : null;
}

interface SwipeableReelProps {
  data: Reel & {
    lab_name?: string;
    lab_image?: string;
    paper_url?: string;
    paper_title?: string;
    caption?: string;
  };
  onSwipe: (direction: "left" | "right") => void;
  isFront: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
}

export function SwipeableReel({
  data,
  onSwipe,
  isFront,
  isMuted,
  onToggleMute,
}: SwipeableReelProps) {
  const router = useRouter();
  // const [isMuted, setIsMuted] = useState(false); // Removed local state
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isLiking, setIsLiking] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  // Motion values for drag
  const [isPlaying, setIsPlaying] = useState(true);
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isLongPressRef = useRef(false);
  const [isLongPressActive, setIsLongPressActive] = useState(false);

  // Motion values for drag
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-10, 10]);
  const opacityLike = useTransform(x, [0, 150], [0, 1]);
  const opacityNope = useTransform(x, [0, -150], [0, 1]);

  // Controls
  const controls = useAnimation();

  useEffect(() => {
    if (isFront && videoRef.current) {
      videoRef.current.currentTime = 0;
      const playPromise = videoRef.current.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => setIsPlaying(true))
          .catch((error) => {
            console.error("Autoplay prevented:", error);
            setIsPlaying(false);
          });
      }

      // Keyboard navigation for reels
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "ArrowRight") {
          // Like
          handleLike();
          controls.start({
            x: 500,
            opacity: 0,
            transition: { duration: 0.2 },
          });
          onSwipe("right");
        } else if (e.key === "ArrowLeft") {
          // Dislike
          handleDislike();
          controls.start({
            x: -500,
            opacity: 0,
            transition: { duration: 0.2 },
          });
          onSwipe("left");
        } else if (e.key === " ") {
          // Spacebar to toggle
          e.preventDefault();
          togglePlay();
        }
      };

      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    } else if (videoRef.current) {
      videoRef.current.pause();
      setIsPlaying(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFront, controls]);

  const togglePlay = () => {
    if (videoRef.current) {
      if (videoRef.current.paused) {
        videoRef.current.play();
        setIsPlaying(true);
      } else {
        videoRef.current.pause();
        setIsPlaying(false);
      }
    }
  };

  const handlePointerDownStrict = () => {
    isLongPressRef.current = false;
    setIsLongPressActive(false);
    longPressTimerRef.current = setTimeout(() => {
      isLongPressRef.current = true;
      setIsLongPressActive(true);
      if (videoRef.current) {
        videoRef.current.playbackRate = 2.0;
        if (navigator.vibrate) {
          navigator.vibrate(5);
        }
      }
    }, 500);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }

    setIsLongPressActive(false);

    if (videoRef.current) {
      videoRef.current.playbackRate = 1.0;
    }

    // If it wasn't a long press (and not a swipe), treat as tap
    // We need to distinguish tap from swipe.
    // Framer motion's onDragEnd handles swipes.
    // If we are here, and x movement is small, it's a tap.
    const isSwipe = Math.abs(x.get()) > 5; // A small threshold

    if (!isLongPressRef.current && !isSwipe) {
      // Check if click was on a button/interactive element
      const target = e.target as HTMLElement;
      const isInteractive =
        target.closest("button") || target.closest(".cursor-pointer");

      // If we clicked on the video container itself (not a button)
      if (!isInteractive) {
        togglePlay();
      }
    }
  };

  const handlePointerLeave = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    setIsLongPressActive(false);
    isLongPressRef.current = false;
    if (videoRef.current) {
      videoRef.current.playbackRate = 1.0;
    }
  };

  const handleLike = async () => {
    if (isLiking) return;
    setIsLiking(true);
    try {
      await api.reels.like(data.id);
      // Mark reel as viewed when user interacts with it
      api.reels.markViewed(data.id).catch(() => {});
    } catch {
      // console.error("Failed to like reel:", error);
    } finally {
      setIsLiking(false);
    }
  };

  const handleDislike = async () => {
    if (isLiking) return;
    setIsLiking(true);
    try {
      await api.reels.dislike(data.id);
      // Mark reel as viewed when user interacts with it
      api.reels.markViewed(data.id).catch(() => {});
    } catch {
      // console.error("Failed to dislike reel:", error);
    } finally {
      setIsLiking(false);
    }
  };

  const handleDragStart = () => {
    // Block drag if 2x long press is active
    if (isLongPressRef.current) {
      x.set(0);
      return;
    }
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.playbackRate = 1.0;
    }
    isLongPressRef.current = false;
  };

  const handleDragEnd = async (_: unknown, info: PanInfo) => {
    // Safety net: if long press was active, reject the swipe
    if (isLongPressRef.current) {
      controls.start({
        x: 0,
        rotate: 0,
        transition: { type: "spring", stiffness: 300, damping: 20 },
      });
      return;
    }
    const offsetX = info.offset.x;
    const velocityX = info.velocity.x;

    if (offsetX > 100 || velocityX > 500) {
      // Right swipe = like
      handleLike();
      await controls.start({
        x: 500,
        opacity: 0,
        transition: { duration: 0.2 },
      });
      onSwipe("right");
    } else if (offsetX < -100 || velocityX < -500) {
      // Left swipe = dislike
      handleDislike();
      await controls.start({
        x: -500,
        opacity: 0,
        transition: { duration: 0.2 },
      });
      onSwipe("left");
    } else {
      controls.start({
        x: 0,
        rotate: 0,
        transition: { type: "spring", stiffness: 300, damping: 20 },
      });
    }
  };

  const openPaper = () => {
    // Construct paper URL from arxiv_id if paper_url is not available
    const paperUrl =
      data.paper_url ||
      (data.arxiv_id ? `https://arxiv.org/abs/${data.arxiv_id}` : null);

    if (paperUrl) {
      const arxivId = data.arxiv_id || extractArxivId(paperUrl);
      if (arxivId) {
        router.push(`/paper/${arxivId}`);
      } else {
        window.open(paperUrl, "_blank");
      }
    }
  };

  const handleShare = async () => {
    // Mark reel as viewed when user shares it
    api.reels.markViewed(data.id).catch(() => {});

    // Get base path from current URL (e.g., /re.search from /re.search/reels)
    const pathMatch = window.location.pathname.match(/^(\/[^/]+)/);
    const basePath = pathMatch ? pathMatch[1] : "";
    const shareUrl = `${window.location.origin}${basePath}/reels?id=${data.id}`;

    // Helper function to copy using legacy method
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
      } catch (err) {
        console.error("Legacy copy failed", err);
        document.body.removeChild(textArea);
        return false;
      }
    };

    // Try Web Share API first (requires HTTPS)
    if (navigator.share) {
      try {
        await navigator.share({ url: shareUrl });
        return;
      } catch (err: unknown) {
        if ((err as Error)?.name === "AbortError") return;

        console.error("Share failed", err);
      }
    }

    // Try modern clipboard API
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Link copied to clipboard");
      return;
    } catch (err) {
      console.error("Copy failed", err);
      // Fall through to legacy method
    }

    // Legacy clipboard method
    if (copyToClipboardLegacy(shareUrl)) {
      toast.success("Link copied to clipboard");
    }
  };

  return (
    <motion.div
      drag={isFront && !isLongPressActive ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.6}
      style={{ x, rotate }}
      animate={controls}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onPointerDown={handlePointerDownStrict}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      className={cn(
        "absolute inset-0 w-full h-full bg-black overflow-hidden shadow-xl rounded-xl",
        isFront
          ? "cursor-grab active:cursor-grabbing z-10"
          : "z-0 scale-95 opacity-50",
      )}
    >
      {/* Progressive Color Tint Overlays */}
      <motion.div
        style={{ opacity: opacityLike }}
        className="absolute inset-0 z-20 pointer-events-none"
      >
        <div className="absolute inset-0 bg-linear-to-l from-green-500/60 via-green-500/30 to-transparent" />
      </motion.div>

      <motion.div
        style={{ opacity: opacityNope }}
        className="absolute inset-0 z-20 pointer-events-none"
      >
        <div className="absolute inset-0 bg-linear-to-r from-red-500/60 via-red-500/30 to-transparent" />
      </motion.div>

      {/* Video Content */}
      <video
        ref={videoRef}
        src={
          data.video_url?.startsWith("http")
            ? data.video_url
            : `${process.env.NEXT_PUBLIC_BASE_PATH || ""}${data.video_url}`
        }
        className="w-full h-full object-cover pointer-events-none"
        loop
        muted={isMuted}
        playsInline
      />

      {/* Play/Pause Overlay Indicator */}
      {!isPlaying && isFront && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
          <div className="bg-black/40 rounded-full p-4">
            <svg
              className="w-12 h-12 text-white fill-white"
              viewBox="0 0 24 24"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
        </div>
      )}

      {/* UI Overlay */}
      <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/90 via-black/40 to-transparent px-6 pt-20 pb-8 pointer-events-auto">
        <div className="flex items-end justify-between">
          <div className="flex-1 mr-4">
            <div
              className="flex items-center gap-2 mb-2 cursor-pointer hover:opacity-80 transition-opacity"
              onClick={(e) => {
                e.stopPropagation();
                if (data.lab_name) {
                  router.push(`/labs/${data.lab_name}`);
                }
              }}
            >
              <div className="w-8 h-8 rounded-full overflow-hidden border border-white/10 bg-black">
                <Image
                  src={
                    data.lab_image ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(data.lab_name || "Research")}&background=random&color=fff`
                  }
                  alt={data.lab_name || "Research Lab"}
                  className="w-full h-full object-cover"
                  width={32}
                  height={32}
                  unoptimized
                />
              </div>
              <span className="text-white font-bold text-sm">
                {data.lab_name || "Research Lab"}
              </span>
            </div>
            <p
              className={cn(
                "text-white text-sm leading-relaxed mb-3 transition-all duration-200 cursor-pointer active:opacity-80",
                !isExpanded && "line-clamp-2",
              )}
              onClick={(e) => {
                e.stopPropagation();
                setIsExpanded(!isExpanded);
              }}
            >
              {data.paper_title || data.caption}
            </p>

            <div className="flex flex-wrap gap-2 mb-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  openPaper();
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white/20 backdrop-blur-md rounded-lg hover:bg-white/30 transition-colors border border-white/30 text-xs font-semibold text-white"
              >
                <span>📄</span> Read Paper
              </button>

              {data.relatedPostId && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    router.push(`/post/${data.relatedPostId}`);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white/20 backdrop-blur-md rounded-lg hover:bg-white/30 transition-colors border border-white/30 text-xs font-semibold text-white"
                >
                  <FileText className="w-3.5 h-3.5" /> View Post
                </button>
              )}

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleShare();
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white/20 backdrop-blur-md rounded-lg hover:bg-white/30 transition-colors border border-white/30 text-xs font-semibold text-white"
              >
                <Share2 className="w-3.5 h-3.5" /> Share
              </button>
            </div>
            {/* 
                <div className="flex items-center gap-2 text-white/70 text-xs">
                    <Music2 className="w-3 h-3" />
                    <span>Original Audio • Filtered</span>
                </div> */}
          </div>
        </div>
      </div>

      {/* Mute Toggle (Clickable) */}
      <button
        onClick={(e) => {
          e.stopPropagation(); // Stop propagation so it doesn't trigger tap
          onToggleMute();
        }}
        className="absolute top-4 right-4 p-2.5 bg-black/40 backdrop-blur-md rounded-full text-white z-30 hover:bg-black/60 transition-colors"
      >
        {isMuted ? (
          <VolumeX className="w-4 h-4" />
        ) : (
          <Volume2 className="w-4 h-4" />
        )}
      </button>
    </motion.div>
  );
}
