"use client";

import { useState, useRef, useEffect } from "react";
import {
  Heart,
  MessageCircle,
  Send,
  MoreHorizontal,
  Music2,
  Volume2,
  VolumeX,
  Newspaper,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "@/lib/api";
import Image from "next/image";
import Link from "next/link";

interface ReelItemProps {
  id: number;
  videoUrl: string;
  caption: string;
  user: {
    username: string;
    avatarUrl?: string;
  };
  likes: number;
  comments: number;
  isActive: boolean;
  relatedPostId?: number | null;
}

export function ReelItem({
  id,
  videoUrl,
  caption,
  user,
  likes,
  comments,
  isActive,
  relatedPostId,
}: ReelItemProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(likes);
  const [showHeart, setShowHeart] = useState(false);
  const [isLiking, setIsLiking] = useState(false);

  useEffect(() => {
    if (isActive) {
      const playPromise = videoRef.current?.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      }
    } else {
      videoRef.current?.pause();
      setIsPlaying(false);
    }
  }, [isActive]);

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
        setIsPlaying(false);
      } else {
        videoRef.current.play();
        setIsPlaying(true);
      }
    }
  };

  const handleLike = async () => {
    if (isLiking) return;
    setIsLiking(true);

    const newLiked = !isLiked;
    // Optimistic update
    setIsLiked(newLiked);
    setLikesCount((prev) => (newLiked ? prev + 1 : prev - 1));

    try {
      if (newLiked) {
        const response = await api.reels.like(id);
        setLikesCount(response.like_count);
      } else {
        await api.reels.removeInteraction(id);
      }
    } catch (error) {
      // Revert on error
      setIsLiked(!newLiked);
      setLikesCount((prev) => (!newLiked ? prev + 1 : prev - 1));
      console.error("Failed to update like:", error);
    } finally {
      setIsLiking(false);
    }
  };

  const handleDoubleTap = () => {
    if (!isLiked) {
      handleLike();
    }
    setShowHeart(true);
    setTimeout(() => setShowHeart(false), 1000);
  };

  return (
    <div className="relative w-full h-full snap-start shrink-0 bg-black overflow-hidden border-b border-ig-elevated/20">
      {/* Video */}
      <video
        ref={videoRef}
        src={videoUrl}
        className="absolute inset-0 w-full h-full object-cover"
        loop
        muted={isMuted} // Start muted for autoplay policies, user can unmute
        playsInline
        onClick={togglePlay}
        onDoubleClick={handleDoubleTap}
      />

      {/* Double Tap Heart Overlay */}
      <AnimatePresence>
        {showHeart && (
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: "spring", damping: 15 }}
            className="absolute inset-0 flex items-center justify-center pointer-events-none"
          >
            <Heart className="w-24 h-24 text-white fill-white drop-shadow-lg" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Overlays */}
      <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/80 via-black/40 to-transparent pt-20 pb-4 px-4 flex items-end justify-between pointer-events-none">
        {/* Bottom Left: User Info & Caption */}
        <div className="flex-1 mr-10 pointer-events-auto">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-8 h-8 rounded-full overflow-hidden border border-white/10 bg-black flex items-center justify-center">
              {user.avatarUrl ? (
                <Image
                  src={user.avatarUrl}
                  alt={user.username}
                  width={32}
                  height={32}
                  className="w-full h-full object-cover"
                  unoptimized
                />
              ) : (
                <div className="w-full h-full bg-ig-elevated" />
              )}
            </div>
            <span className="text-white font-semibold text-sm shadow-sm">
              {user.username}
            </span>
            <button className="text-white text-xs font-semibold bg-transparent border border-white/60 px-2 py-0.5 rounded-lg hover:bg-white/20 transition-colors">
              Follow
            </button>
          </div>
          <p className="text-white text-sm line-clamp-2 mb-2 font-light">
            {caption}{" "}
            <span className="text-white/60 font-medium">#research #viz</span>
          </p>
          <div className="flex items-center gap-2 text-white/90 text-xs">
            <Music2 className="w-3 h-3" />
            <div className="overflow-hidden w-37.5">
              <div className="whitespace-nowrap animate-marquee">
                Original Audio - {user.username} • Trending Research
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Right: Action Sidebar */}
        <div className="flex flex-col items-center gap-4 pointer-events-auto pb-4">
          {relatedPostId && (
            <Link href={`/post/${relatedPostId}`}>
              <button className="flex flex-col items-center gap-1">
                <Newspaper className="w-7 h-7 text-white" />
              </button>
            </Link>
          )}
          <button
            onClick={handleLike}
            disabled={isLiking}
            className="flex flex-col items-center gap-1 group"
          >
            <Heart
              className={cn(
                "w-7 h-7 transition-transform group-active:scale-75",
                isLiked ? "text-ig-red fill-ig-red" : "text-white",
              )}
            />
            <span className="text-white text-xs font-medium">{likesCount}</span>
          </button>

          <button className="flex flex-col items-center gap-1">
            <MessageCircle className="w-7 h-7 text-white -rotate-90" />
            <span className="text-white text-xs font-medium">{comments}</span>
          </button>

          <button className="flex flex-col items-center gap-1">
            <Send className="w-7 h-7 text-white rotate-12" />
          </button>

          <button className="flex flex-col items-center gap-1">
            <MoreHorizontal className="w-7 h-7 text-white" />
          </button>

          <div className="w-7 h-7 rounded-sm border-2 border-white overflow-hidden mt-2">
            {user.avatarUrl ? (
              <Image
                src={user.avatarUrl}
                alt={`${user.username} avatar`}
                width={28}
                height={28}
                className="w-full h-full object-cover"
                unoptimized
              />
            ) : (
              <div className="bg-gray-500 w-full h-full" />
            )}
          </div>
        </div>
      </div>

      {/* Top Right: Volume Toggle */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          setIsMuted(!isMuted);
        }}
        className="absolute top-4 right-4 p-2 bg-black/50 rounded-full text-white pointer-events-auto"
      >
        {isMuted ? (
          <VolumeX className="w-4 h-4" />
        ) : (
          <Volume2 className="w-4 h-4" />
        )}
      </button>
    </div>
  );
}
