"use client";

import { useRef, useEffect, useState, RefObject } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  FileText,
  SkipBack,
  SkipForward,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Drawer } from "vaul";

// VisuallyHidden component for accessibility
function VisuallyHidden({ children }: { children: React.ReactNode }) {
  return (
    <span
      style={{
        position: "absolute",
        border: 0,
        width: 1,
        height: 1,
        padding: 0,
        margin: -1,
        overflow: "hidden",
        clip: "rect(0, 0, 0, 0)",
        whiteSpace: "nowrap",
        wordWrap: "normal",
      }}
    >
      {children}
    </span>
  );
}

interface PodcastPlayerProps {
  id: number;
  title?: string;
  audioUrl?: string;
  script?: string;
  transcript?: string;
  duration?: number;
  // Controls state controlled by parent
  isPlaying: boolean;
  onPlayPause: () => void;
  onTimeUpdate: (currentTime: number) => void;
  onEnded: () => void;
  onNext: () => void;
  onPrev: () => void;
  // Transcript state controlled by parent (for swipe gestures)
  isTranscriptOpen: boolean;
  onTranscriptOpenChange: (open: boolean) => void;
  onSeekTo: (time: number) => void;
  audioRef: RefObject<HTMLAudioElement | null>;
}

export function PodcastPlayer({
  title,
  audioUrl,
  script,
  transcript,
  duration: initialDuration,
  isPlaying,
  onPlayPause,
  onTimeUpdate,
  onEnded,
  onNext,
  onPrev,
  isTranscriptOpen,
  onTranscriptOpenChange,
  onSeekTo,
  audioRef,
}: PodcastPlayerProps) {
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(initialDuration || 0);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [isAudioReady, setIsAudioReady] = useState(false);

  // Reset audio ready state when audioUrl changes
  useEffect(() => {
    Promise.resolve().then(() => {
      setIsAudioReady(false);
      setCurrentTime(0);
    });
  }, [audioUrl]);

  // Set up Media Session API for background playback
  useEffect(() => {
    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: title || "Podcast",
        artist: "re.search",
        album: "Podcasts",
      });

      navigator.mediaSession.setActionHandler("play", () => {
        if (!isPlaying) onPlayPause();
      });
      navigator.mediaSession.setActionHandler("pause", () => {
        if (isPlaying) onPlayPause();
      });
      navigator.mediaSession.setActionHandler("previoustrack", onPrev);
      navigator.mediaSession.setActionHandler("nexttrack", onNext);
      navigator.mediaSession.setActionHandler("seekbackward", () => {
        if (audioRef.current) {
          audioRef.current.currentTime = Math.max(
            0,
            audioRef.current.currentTime - 10,
          );
        }
      });
      navigator.mediaSession.setActionHandler("seekforward", () => {
        if (audioRef.current) {
          audioRef.current.currentTime = Math.min(
            duration,
            audioRef.current.currentTime + 10,
          );
        }
      });
      navigator.mediaSession.setActionHandler("seekto", (details) => {
        if (audioRef.current && details.seekTime !== undefined) {
          audioRef.current.currentTime = details.seekTime;
          setCurrentTime(details.seekTime);
        }
      });
    }
  }, [title, isPlaying, onPlayPause, onPrev, onNext, duration, audioRef]);

  // Update media session playback state
  useEffect(() => {
    if ("mediaSession" in navigator) {
      navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
    }
  }, [isPlaying]);

  // Sync play/pause with parent prop (only when audio is ready)
  useEffect(() => {
    if (audioRef.current && isAudioReady) {
      if (isPlaying) {
        audioRef.current.play().catch(() => console.error("Playback failed"));
      } else {
        audioRef.current.pause();
      }
    }
  }, [isPlaying, isAudioReady, audioRef]);

  const formatTime = (time: number) => {
    if (isNaN(time)) return "00:00";
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      const time = audioRef.current.currentTime;
      setCurrentTime(time);
      onTimeUpdate(time);

      // Update Media Session position state
      if (
        "mediaSession" in navigator &&
        "setPositionState" in navigator.mediaSession
      ) {
        try {
          navigator.mediaSession.setPositionState({
            duration: duration || 0,
            playbackRate: playbackRate,
            position: time,
          });
        } catch {
          // Ignore errors from invalid state
        }
      }
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      const audioDuration = audioRef.current.duration;
      setDuration(audioDuration);
      setIsAudioReady(true);

      // Persist playback rate
      audioRef.current.playbackRate = playbackRate;

      // Initialize Media Session position state with proper duration
      if (
        "mediaSession" in navigator &&
        "setPositionState" in navigator.mediaSession
      ) {
        try {
          navigator.mediaSession.setPositionState({
            duration: audioDuration,
            playbackRate: playbackRate,
            position: 0,
          });
        } catch {
          // Ignore errors
        }
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
      onTimeUpdate(time);
    }
  };

  const skip = (seconds: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime += seconds;
    }
  };

  const changeSpeed = () => {
    const speeds = [1.0, 1.25, 1.5, 2.0, 0.8];
    const currentIndex = speeds.indexOf(playbackRate);
    const nextSpeed = speeds[(currentIndex + 1) % speeds.length];
    setPlaybackRate(nextSpeed);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextSpeed;
    }
  };

  return (
    <div className="bg-ig-elevated/90 backdrop-blur-xl border border-white/10 rounded-xl px-4 py-3 shadow-2xl">
      {/* Progress Bar */}
      <div className="flex items-center gap-2 mb-2">
        <span className="text-[10px] text-ig-secondary w-8 text-right font-mono">
          {formatTime(currentTime)}
        </span>
        <div className="relative flex-1 h-1.5 group">
          <input
            type="range"
            min={0}
            max={duration || 100}
            value={currentTime}
            onChange={handleSeek}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
          />
          <div className="absolute inset-0 bg-white/20 rounded-full overflow-hidden pointer-events-none">
            <div
              className="h-full bg-white transition-all duration-100 ease-linear"
              style={{ width: `${(currentTime / (duration || 1)) * 100}%` }}
            />
          </div>
        </div>
        <span className="text-[10px] text-ig-secondary w-8 font-mono">
          {formatTime(duration)}
        </span>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between max-w-md mx-auto">
        <button
          onClick={changeSpeed}
          className="text-white/50 hover:text-white text-xs font-bold w-8"
        >
          {playbackRate}x
        </button>

        <div className="flex items-center gap-4">
          <button
            onClick={() => {
              if (currentTime > 3 && audioRef.current) {
                audioRef.current.currentTime = 0;
                setCurrentTime(0);
                onTimeUpdate(0);
              } else {
                onPrev();
              }
            }}
            className="text-white/70 hover:text-white transition-colors"
          >
            <SkipBack className="w-5 h-5" />
          </button>

          <button
            onClick={() => skip(-10)}
            className="text-white hover:text-white/80 transition-colors"
          >
            <RotateCcw className="w-5 h-5" />
          </button>

          <button
            onClick={onPlayPause}
            className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-black hover:scale-105 transition-transform"
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 ml-0.5 fill-current" />
            )}
          </button>

          <button
            onClick={() => skip(10)}
            className="text-white hover:text-white/80 transition-colors"
          >
            <RotateCw className="w-5 h-5" />
          </button>

          <button
            onClick={onNext}
            className="text-white/70 hover:text-white transition-colors"
          >
            <SkipForward className="w-5 h-5" />
          </button>
        </div>

        <Drawer.Root
          open={isTranscriptOpen}
          onOpenChange={onTranscriptOpenChange}
        >
          <Drawer.Trigger asChild>
            <button
              className={cn(
                "text-white/50 hover:text-white transition-colors w-8 flex justify-end",
                isTranscriptOpen && "text-white",
              )}
            >
              <FileText className="w-5 h-5" />
            </button>
          </Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Overlay className="fixed inset-0 bg-black/40" />
            <Drawer.Content className="fixed bottom-0 left-0 right-0 h-[85vh] flex flex-col bg-ig-surface rounded-t-[10px] z-50 border-t border-ig-stroke outline-none">
              <VisuallyHidden>
                <Drawer.Title>Podcast Transcript</Drawer.Title>
              </VisuallyHidden>
              <div className="p-4 bg-ig-surface rounded-t-[10px] flex-1 overflow-hidden flex flex-col h-full">
                <div className="mx-auto w-12 h-1.5 shrink-0 rounded-full bg-ig-stroke mb-8" />
                <div className="max-w-md mx-auto w-full flex-1 flex flex-col overflow-hidden">
                  <h3 className="font-bold text-lg text-white mb-4 flex items-center gap-2 bg-ig-surface py-2 z-10">
                    <FileText className="w-5 h-5" /> Transcript
                  </h3>
                  <LiveTranscript
                    transcriptJson={transcript || ""}
                    currentTime={currentTime}
                    fallbackScript={script}
                    onSeekTo={onSeekTo}
                  />
                </div>
              </div>
            </Drawer.Content>
          </Drawer.Portal>
        </Drawer.Root>
      </div>

      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={onEnded}
        />
      )}
    </div>
  );
}

// Helper component for live transcript
function LiveTranscript({
  transcriptJson,
  currentTime,
  fallbackScript,
  onSeekTo,
}: {
  transcriptJson: string;
  currentTime: number;
  fallbackScript?: string;
  onSeekTo: (time: number) => void;
}) {
  const [parsedTranscript, setParsedTranscript] = useState<
    Array<{ word: string; start: number; end: number }>
  >([]);
  const activeWordRef = useRef<HTMLSpanElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isFollowing, setIsFollowing] = useState(true);
  const userScrolling = useRef(false);
  const scrollTimeout = useRef<NodeJS.Timeout | null>(null);
  const programmaticScroll = useRef(false);

  useEffect(() => {
    try {
      if (transcriptJson) {
        Promise.resolve().then(() => {
          setParsedTranscript(JSON.parse(transcriptJson));
        });
      }
    } catch {
      console.error("Failed to parse transcript JSON");
    }
  }, [transcriptJson]);

  // Auto-scroll to active word (only when following)
  useEffect(() => {
    if (isFollowing && activeWordRef.current && !userScrolling.current) {
      programmaticScroll.current = true;
      activeWordRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
        inline: "center",
      });
      // Reset programmatic scroll flag after animation
      // Increased timeout to allow for longer scrolls (especially when opening drawer)
      setTimeout(() => {
        programmaticScroll.current = false;
      }, 1500);
    }
  }, [currentTime, isFollowing]);

  // Reset programmatic scroll on any user interaction
  const handleInteraction = () => {
    programmaticScroll.current = false;
  };

  const scrollStartTop = useRef<number>(0);

  // Handle user scroll - detect manual scrolling and pause auto-follow
  const handleScroll = () => {
    // Ignore scroll events triggered by programmatic scrolling
    if (programmaticScroll.current) {
      return;
    }

    if (!userScrolling.current) {
      userScrolling.current = true;
      // Capture the starting scroll position when user starts scrolling
      if (containerRef.current) {
        scrollStartTop.current = containerRef.current.scrollTop;
      }
    }

    // Calculate distance scrolled from start of interaction
    if (isFollowing && containerRef.current) {
      const delta = Math.abs(
        containerRef.current.scrollTop - scrollStartTop.current,
      );
      // Only break sync if scrolled more than 50px (elasticity threshold)
      if (delta > 50) {
        setIsFollowing(false);
      }
    }

    // Reset the scroll timeout
    if (scrollTimeout.current) {
      clearTimeout(scrollTimeout.current);
    }

    // After 150ms of no scrolling, mark scroll as complete and check for re-sync
    scrollTimeout.current = setTimeout(() => {
      userScrolling.current = false;

      // Check if we are close to the active word to auto-resume syncing
      if (!isFollowing && activeWordRef.current && containerRef.current) {
        const container = containerRef.current;
        const activeEl = activeWordRef.current;

        const containerRect = container.getBoundingClientRect();
        const activeRect = activeEl.getBoundingClientRect();

        // Calculate vertical center relative to viewport
        const containerCenter = containerRect.top + containerRect.height / 2;
        const elementCenter = activeRect.top + activeRect.height / 2;

        // If within 100px, snap back to sync
        if (Math.abs(containerCenter - elementCenter) < 100) {
          setIsFollowing(true);
        }
      }
    }, 150);
  };

  const handleSyncClick = () => {
    setIsFollowing(true);
    // Immediately scroll to current position
    if (activeWordRef.current) {
      programmaticScroll.current = true;
      activeWordRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
        inline: "center",
      });
      setTimeout(() => {
        programmaticScroll.current = false;
      }, 1500);
    }
  };

  const handleWordClick = (startTime: number) => {
    onSeekTo(startTime);
    setIsFollowing(true);
  };

  if (parsedTranscript.length === 0) {
    return (
      <div className="text-sm text-ig-secondary whitespace-pre-wrap leading-relaxed overflow-y-auto flex-1 pb-10">
        {fallbackScript || "Transcript loading..."}
      </div>
    );
  }

  return (
    <div className="relative flex-1 flex flex-col overflow-hidden">
      <div
        ref={containerRef}
        className="space-y-6 pb-20 overflow-y-auto flex-1"
        onScroll={handleScroll}
        onPointerDown={handleInteraction}
        onWheel={handleInteraction}
      >
        <p className="text-lg leading-relaxed font-medium">
          {parsedTranscript.map((item, index) => {
            const isActive =
              currentTime >= item.start && currentTime <= item.end;
            const isPast = currentTime > item.end;
            const nextWord = parsedTranscript[index + 1]?.word;
            // Don't add space if current word ends with hyphen or next word starts with hyphen
            const skipSpace =
              item.word.endsWith("-") || nextWord?.startsWith("-");

            return (
              <span key={index}>
                <span
                  ref={isActive ? activeWordRef : null}
                  onClick={() => handleWordClick(item.start)}
                  className={cn(
                    "transition-colors duration-200 cursor-pointer hover:bg-white/10 rounded px-0.5",
                    isActive
                      ? "text-white bg-white/20"
                      : isPast
                        ? "text-white/80"
                        : "text-white/30",
                  )}
                >
                  {item.word}
                </span>
                {skipSpace ? "" : " "}
              </span>
            );
          })}
        </p>
      </div>

      {/* Sync button - appears when not following */}
      {!isFollowing && (
        <button
          onClick={handleSyncClick}
          className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white text-black px-4 py-2 rounded-full shadow-lg hover:bg-ig-blue/90 transition-colors animate-in fade-in slide-in-from-bottom-2 duration-200"
        >
          <span className="text-sm font-medium">Sync to Podcast</span>
        </button>
      )}
    </div>
  );
}
