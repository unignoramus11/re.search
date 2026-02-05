"use client";

import { useState, useEffect } from "react";
import { ArrowBigUp, ArrowBigDown } from "lucide-react";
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

  // Sync with props when they change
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

    // Optimistic update
    const prevUpvotes = upvotes;
    const prevDownvotes = downvotes;
    const prevUserVote = userVote;

    if (userVote === type) {
      // Remove vote
      setUserVote(null);
      if (type === "up") setUpvotes(upvotes - 1);
      else setDownvotes(downvotes - 1);
    } else if (userVote === null) {
      // New vote
      setUserVote(type);
      if (type === "up") setUpvotes(upvotes + 1);
      else setDownvotes(downvotes + 1);
    } else {
      // Switch vote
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
        // Remove vote
        await api.discussions.removeVote(targetId);
      } else {
        // Add or change vote
        await api.discussions.vote(targetId, type);
      }
    } catch (error) {
      console.error("Failed to vote", error);
      // Rollback on error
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
        "flex items-center rounded-lg transition-colors",
        isVertical
          ? "flex-col gap-0.5 p-1"
          : "flex-row gap-0.5 bg-[#21262d] px-1 py-0.5",
      )}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        onClick={(e) => handleVote("up", e)}
        disabled={isVoting}
        className={cn(
          "p-1.5 rounded-md transition-all duration-150 disabled:opacity-50",
          "hover:text-emerald-300 active:bg-[#30363d] active:scale-90",
          userVote === "up" ? "text-emerald-400" : "text-[#8b949e]",
        )}
        aria-label="Upvote"
      >
        <ArrowBigUp
          className={cn(
            "w-5 h-5 transition-transform",
            userVote === "up" && "fill-emerald-400 scale-110",
          )}
        />
      </button>

      <div
        className={cn(
          "font-semibold text-center tabular-nums min-w-[2ch] transition-colors",
          isVertical ? "text-xs py-0.5" : "text-xs px-1",
          userVote === "up"
            ? "text-emerald-400"
            : userVote === "down"
              ? "text-rose-400"
              : "text-[#e6edf3]",
        )}
      >
        {score}
      </div>

      <button
        onClick={(e) => handleVote("down", e)}
        disabled={isVoting}
        className={cn(
          "p-1.5 rounded-md transition-all duration-150 disabled:opacity-50",
          "hover:text-rose-300 active:bg-[#30363d] active:scale-90",
          userVote === "down" ? "text-rose-400" : "text-[#8b949e]",
        )}
        aria-label="Downvote"
      >
        <ArrowBigDown
          className={cn(
            "w-5 h-5 transition-transform",
            userVote === "down" && "fill-rose-400 scale-110",
          )}
        />
      </button>
    </div>
  );
}
