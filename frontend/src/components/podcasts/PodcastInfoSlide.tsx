"use client";

import { motion } from "framer-motion";

interface PodcastInfoSlideProps {
  title: string;
  description: string;
}

export function PodcastInfoSlide({
  title,
  description,
}: PodcastInfoSlideProps) {
  return (
    <div className="flex flex-col items-center justify-center h-full px-8 text-center">
      <motion.h2
        layoutId="podcast-title"
        className="text-2xl font-bold text-white mb-4 leading-tight w-full wrap-break-word"
      >
        {title}
      </motion.h2>
      <motion.div
        layoutId="podcast-desc"
        className="w-full max-h-[40vh] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-white/20 scrollbar-track-transparent touch-none pointer-events-none md:pointer-events-auto md:touch-auto"
      >
        <p className="text-white/70 text-base leading-relaxed whitespace-pre-wrap">
          {description}
        </p>
      </motion.div>
    </div>
  );
}
