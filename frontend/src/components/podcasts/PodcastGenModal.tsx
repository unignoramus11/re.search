"use client";

import { useState } from "react";
import { Drawer } from "vaul";
import { Loader2, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { toast } from "sonner";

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

interface PodcastGenModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function PodcastGenModal({
  open,
  onOpenChange,
  onSuccess,
}: PodcastGenModalProps) {
  const [arxivId, setArxivId] = useState("");
  const [loading, setLoading] = useState(false);

  const handleGenerate = async () => {
    if (!arxivId.trim()) return;

    setLoading(true);
    try {
      await api.podcasts.generate(arxivId);
      toast.success("Podcast generated successfully!");
      setArxivId("");
      onSuccess();
      onOpenChange(false);
    } catch (error: unknown) {
      const err = error as { message?: string };
      console.error(error);
      toast.error(err.message || "Failed to generate podcast");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 bg-black/40" />
        <Drawer.Content className="bg-ig-surface flex flex-col rounded-t-[10px] fixed bottom-0 left-0 right-0 z-50 border-t border-ig-stroke max-h-[80vh]">
          <VisuallyHidden>
            <Drawer.Title>Generate AI Podcast</Drawer.Title>
          </VisuallyHidden>
          <div className="p-4 bg-ig-surface rounded-t-[10px] flex-1 overflow-y-auto">
            <div className="mx-auto w-12 h-1.5 flex-shrink-0 rounded-full bg-ig-stroke mb-4" />

            <div className="max-w-md mx-auto space-y-4 pb-4">
              <div className="text-center">
                <div className="w-12 h-12 bg-gradient-to-tr from-pink-500 to-orange-500 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Sparkles className="w-6 h-6 text-white" />
                </div>
                <h2 className="font-bold text-lg text-white mb-2">
                  Generate AI Podcast
                </h2>
                <p className="text-xs text-ig-secondary">
                  Turn any ArXiv paper into an engaging audio summary.
                </p>
              </div>

              <div className="space-y-3">
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-white ml-1">
                    ArXiv ID
                  </label>
                  <input
                    type="text"
                    value={arxivId}
                    onChange={(e) => setArxivId(e.target.value)}
                    placeholder="e.g. 1706.03762"
                    className="w-full bg-ig-elevated border border-ig-stroke rounded-lg px-4 py-2.5 text-white placeholder:text-ig-stroke focus:outline-none focus:border-white transition-colors text-sm"
                  />
                </div>

                <button
                  onClick={handleGenerate}
                  disabled={loading || !arxivId}
                  className="w-full bg-white text-black font-semibold py-2.5 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  {loading ? "Generating..." : "Generate Podcast"}
                </button>
              </div>
            </div>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
