"use client";

import { useRef, useEffect, useState } from "react";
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
}

export function PodcastPlayer({
  id,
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
}: PodcastPlayerProps) {
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(initialDuration || 0);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isScriptOpen, setIsScriptOpen] = useState(false);
  const [isAudioReady, setIsAudioReady] = useState(false);

  // Reset audio ready state when audioUrl changes
  useEffect(() => {
    setIsAudioReady(false);
    setCurrentTime(0);
  }, [audioUrl]);

  // Sync play/pause with parent prop (only when audio is ready)
  useEffect(() => {
    if (audioRef.current && isAudioReady) {
      if (isPlaying) {
        audioRef.current.play().catch(e => console.error("Playback failed", e));
      } else {
        audioRef.current.pause();
      }
    }
  }, [isPlaying, isAudioReady]);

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
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
      setIsAudioReady(true);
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
            <span className="text-[10px] text-ig-secondary w-8 text-right font-mono">{formatTime(currentTime)}</span>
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
            <span className="text-[10px] text-ig-secondary w-8 font-mono">{formatTime(duration)}</span>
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

                 <button onClick={() => skip(-10)} className="text-white hover:text-white/80 transition-colors">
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

                 <button onClick={() => skip(10)} className="text-white hover:text-white/80 transition-colors">
                    <RotateCw className="w-5 h-5" />
                 </button>

                 <button onClick={onNext} className="text-white/70 hover:text-white transition-colors">
                    <SkipForward className="w-5 h-5" />
                 </button>
            </div>

            <Drawer.Root open={isScriptOpen} onOpenChange={setIsScriptOpen}>
                <Drawer.Trigger asChild>
                    <button className={cn("text-white/50 hover:text-white transition-colors w-8 flex justify-end", isScriptOpen && "text-white")}>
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
                            <div className="mx-auto w-12 h-1.5 flex-shrink-0 rounded-full bg-ig-stroke mb-8" />
                            <div className="max-w-md mx-auto w-full overflow-y-auto pb-10 flex-1">
                                <h3 className="font-bold text-lg text-white mb-4 flex items-center gap-2 sticky top-0 bg-ig-surface py-2 z-10">
                                    <FileText className="w-5 h-5" /> Transcript
                                </h3>
                                <LiveTranscript 
                                    transcriptJson={transcript || ""}
                                    currentTime={currentTime}
                                    fallbackScript={script}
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
  fallbackScript 
}: { 
  transcriptJson: string; 
  currentTime: number;
  fallbackScript?: string;
}) {
  const [parsedTranscript, setParsedTranscript] = useState<Array<{word: string, start: number, end: number}>>([]);
  const activeWordRef = useRef<HTMLSpanElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      if (transcriptJson) {
        setParsedTranscript(JSON.parse(transcriptJson));
      }
    } catch (e) {
      console.error("Failed to parse transcript JSON", e);
    }
  }, [transcriptJson]);

  // Auto-scroll to active word
  useEffect(() => {
    if (activeWordRef.current) {
        activeWordRef.current.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
            inline: 'center'
        });
    }
  }, [currentTime]);

  if (parsedTranscript.length === 0) {
    return (
      <div className="text-sm text-ig-secondary whitespace-pre-wrap leading-relaxed">
         {fallbackScript || "Transcript loading..."}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="space-y-6 pb-20">
       <p className="text-lg leading-relaxed font-medium">
         {parsedTranscript.map((item, index) => {
           const isActive = currentTime >= item.start && currentTime <= item.end;
           const isPast = currentTime > item.end;
           
           return (
             <span
               key={index}
               ref={isActive ? activeWordRef : null}
               className={cn(
                 "transition-colors duration-200 inline-block mr-1.5 mb-1 cursor-pointer",
                 isActive ? "text-white" : 
                 isPast ? "text-white/80" : 
                 "text-white/30"
               )}
             >
               {item.word}
             </span>
           );
         })}
       </p>
    </div>
  );
}
