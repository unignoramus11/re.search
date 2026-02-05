"use client";

import { motion } from "framer-motion";
import { ReactNode, useEffect, useState } from "react";
import clsx from "clsx";

interface MobileLayoutWrapperProps {
  children: ReactNode;
}

export function MobileLayoutWrapper({ children }: MobileLayoutWrapperProps) {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsClient(true);
  }, []);

  // Show a loading skeleton instead of null to avoid blank screen
  if (!isClient) {
    return (
      <div
        className="w-full bg-black text-white relative overflow-hidden md:flex md:items-center md:justify-center"
        style={{ height: "100dvh" }}
      >
        <div
          className={clsx(
            "w-full h-full relative bg-black flex flex-col",
            "md:w-[375px] md:h-[812px] md:max-h-[90vh] md:border md:border-ig-stroke md:rounded-[32px] md:shadow-2xl md:overflow-hidden",
          )}
        >
          <div className="flex-1 flex items-center justify-center">
            <div className="animate-spin w-8 h-8 border-2 border-white border-t-transparent rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-full bg-black text-white relative overflow-hidden md:flex md:items-center md:justify-center"
      style={{ height: "100dvh" }}
    >
      {/* Desktop Background Ambience usually - keeping it simple black for now */}

      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className={clsx(
          "w-full h-full relative bg-black flex flex-col",
          "md:w-[375px] md:h-[812px] md:max-h-[90vh] md:border md:border-ig-stroke md:rounded-[32px] md:shadow-2xl md:overflow-hidden",
        )}
      >
        {children}
      </motion.div>
    </div>
  );
}
