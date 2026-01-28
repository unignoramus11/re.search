"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";

export default function ProfileRedirectPage() {
    const router = useRouter();

    const { data: user, isLoading, isError } = useQuery({
        queryKey: ["me"],
        queryFn: () => api.users.getProfile(),
        retry: false,
    });

    useEffect(() => {
        if (!isLoading) {
            if (user) {
                router.replace(`/profile/${user.username}`);
            } else if (isError) {
                router.replace("/auth");
            }
        }
    }, [user, isLoading, isError, router]);

    return (
        <div className="h-full bg-black flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-neutral-500" />
        </div>
    );
}
