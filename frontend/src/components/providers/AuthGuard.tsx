"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    // Check for token in localStorage
    const token = localStorage.getItem("token");
    const isAuthPage = pathname?.startsWith("/auth");

    if (!token) {
      if (!isAuthPage) {
        // Not logged in and not on auth page -> redirect to auth
        router.replace("/auth");
      } else {
        // Not logged in but on auth page -> allow
        setAuthorized(true);
      }
    } else {
      if (isAuthPage) {
        // Logged in but on auth page -> allow them to stay (maybe they want to switch accounts)
        // router.replace("/");
        setAuthorized(true);
      } else {
        // Logged in and not on auth page -> allow
        setAuthorized(true);
      }
    }
  }, [pathname, router]);

  // Show loading while checking auth
  if (!authorized) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-black text-white">
        <Loader2 className="h-8 w-8 animate-spin text-neutral-500" />
      </div>
    );
  }

  return <>{children}</>;
}
