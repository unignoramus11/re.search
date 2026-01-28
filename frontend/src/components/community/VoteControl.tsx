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
}

export function VoteControl({ 
  initialUpvotes, 
  initialDownvotes, 
  targetId, 
  initialUserVote = null,
  orientation = "horizontal"
}: VoteControlProps) {
  const [upvotes, setUpvotes] = useState(initialUpvotes);
  const [downvotes, setDownvotes] = useState(initialDownvotes);
  const [userVote, setUserVote] = useState<"up" | "down" | null>(initialUserVote);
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
    <div className={cn(
      "flex items-center gap-0.5",
      isVertical ? "flex-col bg-transparent" : "flex-row bg-neutral-800/80 px-2 py-1 rounded-full"
    )}>
      <button 
        onClick={(e) => handleVote("up", e)}
        disabled={isVoting}
        className={cn(
            "p-1 rounded-md hover:bg-white/10 transition-colors disabled:opacity-50",
            userVote === "up" ? "text-orange-500" : "text-neutral-400 hover:text-orange-400"
        )}
      >
        <ArrowBigUp className={cn(
          isVertical ? "w-6 h-6" : "w-5 h-5", 
          userVote === "up" && "fill-current"
        )} />
      </button>
      
      <span className={cn(
          "font-bold text-center",
          isVertical ? "text-sm min-w-[24px]" : "text-xs min-w-[20px]",
          userVote === "up" ? "text-orange-500" : 
          userVote === "down" ? "text-blue-500" : "text-white"
      )}>
        {score}
      </span>
      
      <button 
        onClick={(e) => handleVote("down", e)}
        disabled={isVoting}
        className={cn(
            "p-1 rounded-md hover:bg-white/10 transition-colors disabled:opacity-50",
            userVote === "down" ? "text-blue-500" : "text-neutral-400 hover:text-blue-400"
        )}
      >
        <ArrowBigDown className={cn(
          isVertical ? "w-6 h-6" : "w-5 h-5", 
          userVote === "down" && "fill-current"
        )} />
      </button>
    </div>
  );
}
