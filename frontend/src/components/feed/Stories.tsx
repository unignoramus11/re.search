"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { StoryViewer } from "./StoryViewer";

// Removed hardcoded STORIES array

interface Story {
  id: number;
  lab_name: string;
  lab_image: string;
  story_image: string;
  title: string;
  paper_url: string;
  result?: string;
  insight?: string;
}

export function Stories() {
  const [stories, setStories] = useState<Story[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedStoryIndex, setSelectedStoryIndex] = useState<number | null>(
    null,
  );

  useEffect(() => {
    const loadStories = async () => {
      try {
        const data = await api.stories.getRecent();
        setStories(data);
      } catch (e) {
        console.error("Failed to load stories", e);
      } finally {
        setIsLoading(false);
      }
    };
    loadStories();
  }, []);

  if (isLoading) {
    return (
      <div className="w-full overflow-x-auto scrollbar-hide py-2 border-b border-ig-stroke/50 bg-black">
        <div className="flex gap-4 px-4 min-w-max">
          {/* Loading skeleton */}
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex flex-col items-center gap-1.5">
              <div className="w-18 h-18 rounded-full p-0.75 bg-gray-800 animate-pulse" />
              <div className="w-16 h-2 bg-gray-800 rounded animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (stories.length === 0) {
    return null; // No stories, don't render the section
  }

  return (
    <>
      <div className="w-full overflow-x-auto scrollbar-hide py-2 border-b border-ig-stroke/50 bg-black">
        <div className="flex gap-4 px-4 min-w-max">
          {stories.map((story, i) => (
            <div
              key={story.id}
              className="flex flex-col items-center gap-1.5 cursor-pointer active:opacity-80 transition-opacity"
              onClick={() => setSelectedStoryIndex(i)}
            >
              <div className="w-18 h-18 rounded-full p-0.75 bg-[linear-gradient(45deg,#540863,#92487A,#E49BA6,#FFD3D5)]">
                <div className="w-full h-full rounded-full border-[3px] border-black bg-black flex items-center justify-center overflow-hidden relative">
                  <Image
                    src={story.lab_image || story.story_image}
                    alt={story.lab_name}
                    className="w-full h-full object-cover"
                    width={72}
                    height={72}
                    unoptimized
                  />
                </div>
              </div>
              <span className="text-[11px] text-white truncate w-18.5 text-center">
                {story.lab_name}
              </span>
            </div>
          ))}
        </div>
      </div>

      {selectedStoryIndex !== null && (
        <StoryViewer
          stories={stories}
          initialIndex={selectedStoryIndex}
          onClose={() => setSelectedStoryIndex(null)}
        />
      )}
    </>
  );
}
