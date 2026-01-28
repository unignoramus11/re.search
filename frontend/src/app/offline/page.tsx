"use client";

import { WifiOff, RefreshCw } from "lucide-react";

export default function OfflinePage() {
  const handleRetry = () => {
    window.location.reload();
  };

  return (
    <div
      className="flex flex-col items-center justify-center bg-black text-white p-6"
      style={{ minHeight: "100dvh" }}
    >
      <div className="flex flex-col items-center text-center max-w-md">
        <div className="w-20 h-20 rounded-full bg-neutral-900 flex items-center justify-center mb-6">
          <WifiOff className="w-10 h-10 text-neutral-400" />
        </div>

        <h1 className="text-2xl font-bold mb-2">You&apos;re Offline</h1>

        <p className="text-neutral-400 mb-8">
          It looks like you&apos;ve lost your internet connection. Please check
          your network settings and try again.
        </p>

        <button
          onClick={handleRetry}
          className="flex items-center gap-2 px-6 py-3 bg-white text-black rounded-full font-medium hover:bg-neutral-200 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Try Again
        </button>
      </div>
    </div>
  );
}
