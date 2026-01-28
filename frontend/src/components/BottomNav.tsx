"use client";

import { Home, Compass, Film, Users, User, Search, Headphones } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { AnimatePresence, motion } from "framer-motion";

const NAV_ITEMS = [
  { href: "/", icon: Home, label: "Home" },
  { href: "/explore", icon: Search, label: "Explore" },
  { href: "/reels", icon: Film, label: "Reels" },
  { href: "/podcasts", icon: Headphones, label: "Podcasts" },
  { href: "/community", icon: Users, label: "Community" },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 w-full z-50 bg-black/90 backdrop-blur-xl border-t border-white/5 px-6 pb-3 pt-2 md:absolute md:bottom-0 rounded-t-xl">
      <div className="flex items-center justify-between relative">
        {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
          // Use startsWith for routes with sub-pages, exact match for home
          const isActive = href === "/"
            ? pathname === "/"
            : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className="relative flex flex-col items-center justify-center gap-1 w-14 h-14 z-10"
            >
              {isActive && (
                <motion.div
                  layoutId="activeTab"
                  className="absolute inset-0 bg-white rounded-2xl -z-10 m-0.75"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
              <Icon
                className={cn(
                  "w-6 h-6 transition-colors duration-200 z-20",
                  isActive ? "text-black" : "text-neutral-400 hover:text-white"
                )}
                strokeWidth={isActive ? 2.5 : 2} // Slightly bolder active
              />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
