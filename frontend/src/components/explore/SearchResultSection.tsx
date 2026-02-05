"use client";

import { ChevronRight, LucideIcon } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import React from "react";

interface SearchResultSectionProps {
  title: string;
  icon: LucideIcon;
  count: number;
  accentColor?: string;
  children: React.ReactNode;
  layout?: "grid" | "list" | "horizontal-single" | "horizontal-double";
  gridCols?: 2 | 3;
  onSeeAll?: () => void;
  isExpanded?: boolean;
}

export function SearchResultSection({
  title,
  icon: Icon,
  count,
  accentColor = "text-white",
  children,
  layout = "list",
  gridCols = 3,
  onSeeAll,
}: SearchResultSectionProps) {
  if (count === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="mb-6"
    >
      {/* Section Header */}
      <div className="flex items-center justify-between px-4 mb-3">
        <div className="flex items-center gap-2">
          <Icon className={cn("w-5 h-5", accentColor)} />
          <h2 className="text-base font-bold text-white">{title}</h2>
        </div>

        {onSeeAll && count > 3 && (
          <button
            onClick={onSeeAll}
            className="flex items-center gap-1 text-sm text-blue-400 hover:text-blue-300 transition-colors"
          >
            See all
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Content */}
      <div
        className={cn(
          layout === "grid"
            ? `grid gap-3 ${gridCols === 2 ? "grid-cols-2" : "grid-cols-3"}`
            : layout === "horizontal-single"
              ? "grid grid-rows-1 grid-flow-col auto-cols-[40%] sm:auto-cols-[25%] md:auto-cols-[18%] lg:auto-cols-[220px] gap-3 overflow-x-auto pb-4 px-4 scrollbar-hide snap-x"
              : layout === "horizontal-double"
                ? cn(
                    "grid grid-flow-col auto-cols-[45%] sm:auto-cols-[25%] md:auto-cols-[18%] lg:auto-cols-[200px] gap-3 overflow-x-auto pb-4 px-4 scrollbar-hide snap-x",
                    count <= 4 ? "grid-rows-1" : "grid-rows-2",
                  )
                : "flex flex-col gap-2 px-4",
        )}
      >
        {children}
      </div>
    </motion.div>
  );
}
