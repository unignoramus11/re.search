"use client";

import { Drawer } from "vaul";
import { List, GripVertical, X, Share2 } from "lucide-react";
import { Reorder, useDragControls } from "framer-motion";
import { cn } from "@/lib/utils";
import { Podcast } from "@/lib/api";
import { toast } from "sonner";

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

const QueueItem = ({
  podcast,
  isActive,
  onSelect,
  onShare,
}: {
  podcast: Podcast;
  isActive: boolean;
  onSelect: () => void;
  onShare: (e: React.MouseEvent) => void;
}) => {
  const controls = useDragControls();

  return (
    <Reorder.Item
      value={podcast}
      id={podcast.id.toString()}
      className={cn(
        "flex items-center gap-3 p-3 rounded-lg bg-ig-elevated border border-ig-stroke mb-2 select-none",
        isActive && "border-ig-blue bg-ig-blue/10",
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
        <h4
          className={cn(
            "text-sm font-semibold truncate",
            isActive ? "text-ig-blue" : "text-white",
          )}
        >
          {podcast.title}
        </h4>
        <p className="text-xs text-white/50 truncate">{podcast.description}</p>
      </div>
      <button
         onClick={onShare}
         className="p-2 text-white/40 hover:text-white transition-colors"
       >
        <Share2 className="w-4 h-4" />
       </button>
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
  const handleShare = async (e: React.MouseEvent, podcastId: number) => {
    e.stopPropagation();

    // Get base path from current URL (e.g., /re.search from /re.search/post/123)
    const pathMatch = window.location.pathname.match(/^(\/[^/]+)/);
    const basePath = pathMatch ? pathMatch[1] : "";
    const shareUrl = `${window.location.origin}${basePath}/podcasts?id=${podcastId}`;

    // Helper function to copy using legacy method (works without HTTPS)
    const copyToClipboardLegacy = (text: string, targetElement: HTMLElement | null): boolean => {
      const textArea = document.createElement("textarea");
      textArea.value = text;
      
      // extensive styling to ensure it's not visible but part of layout
      textArea.style.position = "absolute";
      textArea.style.opacity = "0";
      textArea.style.pointerEvents = "none";
      textArea.style.left = "0";
      textArea.style.top = "0";
      
      // Append to the specific container if possible (to bypass focus trap), otherwise body
      const container = targetElement || document.body;
      container.appendChild(textArea);
      
      textArea.focus();
      textArea.select();
      try {
        const success = document.execCommand("copy");
        container.removeChild(textArea);
        return success;
      } catch {
        if (container.contains(textArea)) {
          container.removeChild(textArea);
        }
        return false;
      }
    };

    // Try Web Share API first (for native share sheet on mobile - requires HTTPS)
    if (navigator.share) {
      try {
        await navigator.share({ url: shareUrl });
        return;
      } catch (error: unknown) {
        if ((error as Error)?.name === "AbortError") return; // User cancelled
        // Fall through to clipboard
      }
    }

    // Try modern clipboard API
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(shareUrl);
        toast.success("Link copied to clipboard");
        return;
      }
    } catch {
      // Fall through to legacy method
    }

    // Legacy clipboard method (fallback)
    // Pass the button's parent (QueueItem) or closer container to ensure focus stays in Drawer
    // We cast e.currentTarget to HTMLElement to be safe
    const target = e.currentTarget as HTMLElement;
    if (copyToClipboardLegacy(shareUrl, target.parentElement)) {
      toast.success("Link copied to clipboard");
    } else {
        toast.error("Failed to copy link");
    }
  };

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} direction="top">
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 bg-black/40 backdrop-blur-sm z-100" />
        <Drawer.Content className="bg-ig-surface flex flex-col rounded-b-[10px] fixed top-0 left-0 right-0 z-100 h-[50vh] border-b border-ig-stroke outline-none">
          <VisuallyHidden>
            <Drawer.Title>Podcast Queue</Drawer.Title>
          </VisuallyHidden>

          <div className="p-4 bg-ig-surface flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto min-h-0" data-vaul-no-drag>
              <Reorder.Group
                axis="y"
                values={queue}
                onReorder={onReorder}
                className="space-y-2"
              >
                {queue.map((podcast) => (
                  <QueueItem
                    key={podcast.id}
                    podcast={podcast}
                    isActive={podcast.id === currentPodcastId}
                    onSelect={() => {
                      onSelect(podcast);
                      onOpenChange(false);
                    }}
                    onShare={(e) => handleShare(e, podcast.id)}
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
            <div className="w-12 h-1.5 shrink-0 rounded-full bg-ig-stroke" />
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
