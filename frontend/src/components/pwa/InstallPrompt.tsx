"use client";

import { useInstallPrompt } from "@/hooks/useInstallPrompt";
import { AnimatePresence, motion } from "framer-motion";
import { X, Download } from "lucide-react";
import { useState, useEffect } from "react";

export function InstallPrompt() {
  const { isInstallPromptAvailable, promptInstall, isAppInstalled } = useInstallPrompt();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const isDismissed = localStorage.getItem("pwa_install_dismissed") === "true";
    if (isInstallPromptAvailable && !isAppInstalled && !isDismissed) {
      setTimeout(() => setIsVisible(true), 0);
    }
  }, [isInstallPromptAvailable, isAppInstalled]);

  const handleDismiss = () => {
    localStorage.setItem("pwa_install_dismissed", "true");
    setIsVisible(false);
  };

  const handleInstall = () => {
    promptInstall();
    setIsVisible(false);
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className="fixed bottom-4 left-4 right-4 z-50 md:left-auto md:right-4 md:w-96"
        >
          <div className="bg-neutral-900 border border-neutral-800 rounded-lg shadow-lg p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="bg-white/10 p-2 rounded-lg">
                <Download className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-sm font-medium text-white">Install App</h3>
                <p className="text-xs text-neutral-400">
                  Add to home screen for better experience
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleDismiss}
                className="p-2 text-neutral-400 hover:text-white transition-colors"
                aria-label="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
              <button
                onClick={handleInstall}
                className="px-3 py-1.5 bg-white text-black text-xs font-medium rounded-md hover:bg-neutral-200 transition-colors"
              >
                Install
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
