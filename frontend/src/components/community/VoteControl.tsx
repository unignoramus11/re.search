"use client";

import { useState, useEffect } from "react";
import { ChevronUp, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";

interface VoteControlProps {
  initialUpvotes: number;
  initialDownvotes: number;
  targetId: number;
  initialUserVote?: "up" | "down" | null;
  orientation?: "horizontal" | "vertical";
  communityColor?: string;
}

export function VoteControl({
  initialUpvotes,
  initialDownvotes,
  targetId,
  initialUserVote = null,
  orientation = "horizontal",
}: VoteControlProps) {
  const [upvotes, setUpvotes] = useState(initialUpvotes);
  const [downvotes, setDownvotes] = useState(initialDownvotes);
  const [userVote, setUserVote] = useState<"up" | "down" | null>(
    initialUserVote,
  );
  const [isVoting, setIsVoting] = useState(false);
  const [animateVote, setAnimateVote] = useState<"up" | "down" | null>(null);
  const [scoreChanged, setScoreChanged] = useState(false);

  useEffect(() => {
    setUpvotes(initialUpvotes);
    setDownvotes(initialDownvotes);
    setUserVote(initialUserVote);
  }, [initialUpvotes, initialDownvotes, initialUserVote]);

  const score = upvotes - downvotes;

  const handleVote = async (type: "up" | "down", e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();

    if (isVoting) return;
    setIsVoting(true);
    setAnimateVote(type);
    setScoreChanged(true);

    // Reset animation after a short delay
    setTimeout(() => setAnimateVote(null), 300);
    setTimeout(() => setScoreChanged(false), 400);

    const prevUpvotes = upvotes;
    const prevDownvotes = downvotes;
    const prevUserVote = userVote;

    if (userVote === type) {
      setUserVote(null);
      if (type === "up") setUpvotes(upvotes - 1);
      else setDownvotes(downvotes - 1);
    } else if (userVote === null) {
      setUserVote(type);
      if (type === "up") setUpvotes(upvotes + 1);
      else setDownvotes(downvotes + 1);
    } else {
      setUserVote(type);
      if (type === "up") {
        setUpvotes(upvotes + 1);
        setDownvotes(downvotes - 1);
      } else {
        setUpvotes(upvotes - 1);
        setDownvotes(downvotes + 1);
      }
    }

    try {
      if (prevUserVote === type) {
        await api.discussions.removeVote(targetId);
      } else {
        await api.discussions.vote(targetId, type);
      }
    } catch (error) {
      console.error("Failed to vote", error);
      setUpvotes(prevUpvotes);
      setDownvotes(prevDownvotes);
      setUserVote(prevUserVote);
    } finally {
      setIsVoting(false);
    }
  };

  const isVertical = orientation === "vertical";

  return (
    <div
      className={cn(
        "flex items-center transition-colors",
        isVertical ? "flex-col gap-0" : "flex-row gap-0",
      )}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Upvote */}
      <button
        onClick={(e) => handleVote("up", e)}
        disabled={isVoting}
        className={cn(
          "p-1 rounded transition-all duration-150 disabled:opacity-50",
          "active:scale-90",
          animateVote === "up",
          userVote === "up"
            ? "text-[#3fb950]"
            : "text-[#7d8590] hover:text-[#3fb950] hover:bg-[#3fb950]/10 hover:scale-110",
        )}
        aria-label="Upvote"
      >
        <ChevronUp
          className={cn(
            "w-5 h-5 transition-all duration-200",
            userVote === "up" && "fill-[#3fb950]",
            animateVote === "up" && "scale-125",
          )}
          strokeWidth={userVote === "up" ? 7 : 2}
        />
      </button>

      {/* Net Score */}
      <span
        className={cn(
          "font-semibold text-sm tabular-nums min-w-[2ch] text-center transition-all duration-200",
          scoreChanged && "scale-125",
          userVote === "up"
            ? "text-[#3fb950]"
            : userVote === "down"
              ? "text-[#f85149]"
              : "text-[#e6edf3]",
        )}
      >
        {score}
      </span>

      {/* Downvote */}
      <button
        onClick={(e) => handleVote("down", e)}
        disabled={isVoting}
        className={cn(
          "p-1 rounded transition-all duration-150 disabled:opacity-50",
          "active:scale-90",
          animateVote === "down",
          userVote === "down"
            ? "text-[#f85149]"
            : "text-[#7d8590] hover:text-[#f85149] hover:bg-[#f85149]/10 hover:scale-110",
        )}
        aria-label="Downvote"
      >
        <ChevronDown
          className={cn(
            "w-5 h-5 transition-all duration-200",
            userVote === "down" && "fill-[#f85149]",
            animateVote === "down" && "scale-125",
          )}
          strokeWidth={userVote === "down" ? 7 : 2}
        />
      </button>
    </div>
  );
}
