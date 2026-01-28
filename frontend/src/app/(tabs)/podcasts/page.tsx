"use client";

import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Headphones, ExternalLink, Loader2, List } from "lucide-react";
import { api } from "@/lib/api";
import { PodcastPlayer } from "@/components/podcasts/PodcastPlayer";
import { PodcastInfoSlide } from "@/components/podcasts/PodcastInfoSlide";
import { PodcastQueue } from "@/components/podcasts/PodcastQueue";
import { motion, AnimatePresence } from "framer-motion";
import { ShootingStars } from "@/components/ui/shooting-stars";
import { StarsBackground } from "@/components/ui/stars-background";

export default function PodcastsPage() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [queue, setQueue] = useState<any[]>([]);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isTranscriptOpen, setIsTranscriptOpen] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  // Fetch all podcasts
  const { data: podcasts, isLoading, error } = useQuery({
    queryKey: ["podcasts"],
    queryFn: () => api.podcasts.getAll(),
  });

  // Initialize queue when podcasts load
  useEffect(() => {
    if (podcasts && podcasts.length > 0) {
        setQueue(podcasts);
    }
  }, [podcasts]);

  const currentPodcast = queue[currentIndex];

  const handleNext = () => {
    if (currentIndex < queue.length - 1) {
        setCurrentIndex(prev => prev + 1);
    } else {
        // Cycle back to start
        setCurrentIndex(0);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
        setCurrentIndex(prev => prev - 1);
    } else {
        // Cycle to end
        setCurrentIndex(queue.length - 1);
    }
  };

  const handleDragEnd = (event: any, info: any) => {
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

  const handleQueueReorder = (newQueue: any[]) => {
      setQueue(newQueue);
      // Adjust currentIndex if necessary to keep playing the same song, or just let it stay at index
      // Simpler approach: If playing, keep playing current ID
      const currentId = currentPodcast?.id;
      const newIndex = newQueue.findIndex(p => p.id === currentId);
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
      <div className="px-4 py-4 flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent z-50 absolute top-0 left-0 right-0">
        <button 
            onClick={() => setIsQueueOpen(true)}
            className="p-2 -ml-2 text-white/70 hover:text-white"
        >
            <List className="w-6 h-6" />
        </button>
        
        <span className="text-xs font-bold tracking-widest text-white/50 uppercase">Podcast</span>
        
        {currentPodcast?.paper_url ? (
             <a href={currentPodcast.paper_url} target="_blank" rel="noopener noreferrer" className="p-2 -mr-2 text-white/70 hover:text-white">
                <ExternalLink className="w-6 h-6" />
            </a>
        ) : (
            <div className="w-10" />
        )}
      </div>

      {/* Main Content (Swiper) */}
      <div className="flex-1 flex flex-col relative z-10">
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
      <div className="z-30 absolute bottom-[2rem] left-0 right-0 px-4 flex justify-center w-full pointer-events-none">
          <div className="w-full max-w-2xl pointer-events-auto">
              <PodcastPlayer 
                id={currentPodcast.id}
                title={currentPodcast.title}
                audioUrl={currentPodcast.audio_url ? (currentPodcast.audio_url.startsWith('http') ? currentPodcast.audio_url : `${process.env.NEXT_PUBLIC_API_URL}${currentPodcast.audio_url}`) : undefined}
                script={currentPodcast.script}
                transcript={currentPodcast.transcript_json}
                duration={currentPodcast.duration}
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
            const index = queue.findIndex(p => p.id === podcast.id);
            if (index !== -1) setCurrentIndex(index);
        }}
      />
    </div>
  );
}

