"use client";

import { BottomNav } from "@/components/BottomNav";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export default function TabsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isReelsOrPodcast =
    pathname.startsWith("/reels") || pathname.startsWith("/podcasts");

  return (
    <div className="flex flex-col h-full bg-black">
      <div
        className={cn(
          "flex-1 overflow-y-auto scrollbar-hide pb-16",
          !isReelsOrPodcast && "pb-20",
        )}
      >
        {children}
      </div>
      <BottomNav />
    </div>
  );
}
