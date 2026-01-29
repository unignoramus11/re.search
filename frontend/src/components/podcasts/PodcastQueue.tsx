"use client";

import { Drawer } from "vaul";
import { List, GripVertical, X } from "lucide-react";
import { Reorder, useDragControls } from "framer-motion";
import { cn } from "@/lib/utils";
import { useState } from "react";

interface Podcast {
  id: number;
  title: string;
  description: string;
  duration?: number;
  // ... other fields
}

interface PodcastQueueProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  queue: Podcast[];
  currentPodcastId: number;
  onReorder: (newQueue: Podcast[]) => void;
  onSelect: (podcast: Podcast) => void;
}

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

const QueueItem = ({ podcast, isActive, onSelect }: { podcast: Podcast; isActive: boolean; onSelect: () => void }) => {
  const controls = useDragControls();

  return (
    <Reorder.Item
      value={podcast}
      id={podcast.id.toString()}
      className={cn(
        "flex items-center gap-3 p-3 rounded-lg bg-ig-elevated border border-ig-stroke mb-2 select-none",
        isActive && "border-ig-blue bg-ig-blue/10"
      )}
      dragListener={false}
      dragControls={controls}
    >
      <div
        className="cursor-move p-1 text-white/40 hover:text-white touch-none"
        onPointerDown={(e) => controls.start(e)}
      >
        <GripVertical className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0 cursor-pointer" onClick={onSelect}>
        <h4 className={cn("text-sm font-semibold truncate", isActive ? "text-ig-blue" : "text-white")}>
          {podcast.title}
        </h4>
        <p className="text-xs text-white/50 truncate">
          {podcast.description}
        </p>
      </div>
    </Reorder.Item>
  );
};

export function PodcastQueue({
  open,
  onOpenChange,
  queue,
  currentPodcastId,
  onReorder,
  onSelect,
}: PodcastQueueProps) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} direction="top">
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[100]" />
        <Drawer.Content className="bg-ig-surface flex flex-col rounded-b-[10px] fixed top-0 left-0 right-0 z-[100] h-[50vh] border-b border-ig-stroke outline-none">
          <VisuallyHidden>
            <Drawer.Title>Podcast Queue</Drawer.Title>
          </VisuallyHidden>
          
          <div className="p-4 bg-ig-surface flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto min-h-0" data-vaul-no-drag>
              <Reorder.Group axis="y" values={queue} onReorder={onReorder} className="space-y-2">
                {queue.map((podcast) => (
                  <QueueItem
                    key={podcast.id}
                    podcast={podcast}
                    isActive={podcast.id === currentPodcastId}
                    onSelect={() => {
                      onSelect(podcast);
                      onOpenChange(false);
                    }}
                  />
                ))}
              </Reorder.Group>
            </div>

            <div className="flex items-center justify-between mt-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <List className="w-5 h-5" /> Up Next
              </h2>
              <button 
                onClick={() => onOpenChange(false)}
                className="p-2 bg-ig-elevated rounded-full text-white/70 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
          
          <div className="p-4 pt-0 bg-ig-surface rounded-b-[10px] flex justify-center">
            <div className="w-12 h-1.5 flex-shrink-0 rounded-full bg-ig-stroke" />
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
