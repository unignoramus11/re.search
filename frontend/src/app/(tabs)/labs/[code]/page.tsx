"use client";

import Image from "next/image";
import { use, useRef, useEffect } from "react";
import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import {
  FlaskConical,
  Loader2,
  ExternalLink,
  ArrowLeft,
  FileText,
} from "lucide-react";
import { api } from "@/lib/api";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PaperGridItem } from "@/components/explore/PaperGridItem";

interface LabPageProps {
  params: Promise<{
    code: string;
  }>;
}

export default function LabPage({ params }: LabPageProps) {
  const router = useRouter();
  const { code } = use(params);

  const {
    data: lab,
    isLoading: labLoading,
    isError,
  } = useQuery({
    queryKey: ["lab", code],
    queryFn: () => api.labs.getByCode(code),
    retry: false,
  });

  const {
    data: papersData,
    isLoading: papersLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["lab-papers", code],
    queryFn: ({ pageParam = 0 }) => {
      const limit = 10;
      return api.labs.getPapersByCode(code, limit, pageParam as number);
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const limit = 10;
      if (lastPage.length < limit) return undefined;
      return allPages.length * limit;
    },
    enabled: !!lab,
  });

  const papers = papersData?.pages.flat() || [];

  // Intersection Observer for infinite scrolling
  const observerTarget = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.1 },
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (labLoading) {
    return (
      <div className="h-full bg-ig-black flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-ig-secondary" />
      </div>
    );
  }

  if (isError || !lab) {
    return (
      <div className="h-full bg-ig-black flex flex-col items-center justify-center text-white">
        <FlaskConical className="w-16 h-16 mb-4 text-ig-secondary/50" />
        <h2 className="text-xl font-semibold mb-2">Lab not found</h2>
        <p className="text-sm text-ig-secondary mb-6">
          The lab you&apos;re looking for doesn&apos;t exist.
        </p>
        <Link
          href="/labs"
          className="px-4 py-2 bg-blue-500 hover:bg-blue-600 rounded-lg transition-colors"
        >
          Back to Labs
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-ig-black text-white">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-ig-black/95 backdrop-blur border-b border-ig-stroke">
        <div className="max-w-4xl mx-auto px-4 py-3">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 text-ig-secondary hover:text-white transition-colors mb-3"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm font-medium">Back</span>
          </button>

          <div className="flex items-start gap-4">
            {/* Lab Icon */}
            <div className="w-16 h-16 rounded-xl border border-ig-stroke bg-ig-elevated flex-shrink-0 overflow-hidden">
              {lab.image_url ? (
                <Image
                  src={lab.image_url}
                  alt={lab.name}
                  className="w-full h-full object-cover"
                  width={64}
                  height={64}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-tr from-blue-500 to-purple-600 text-lg font-bold text-white">
                  {lab.code}
                </div>
              )}
            </div>

            {/* Lab Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <h1 className="text-2xl font-bold text-white truncate">
                    {lab.name}
                  </h1>
                  <p className="text-sm text-ig-secondary mt-1">
                    {lab.field_of_study}
                  </p>
                </div>
                <span className="text-xs font-mono text-ig-secondary bg-ig-elevated px-3 py-1.5 rounded-lg border border-ig-stroke flex-shrink-0">
                  {lab.code}
                </span>
              </div>

              {lab.description && (
                <p className="text-sm text-white/80 mt-3 leading-relaxed">
                  {lab.description}
                </p>
              )}

              {lab.website && (
                <a
                  href={lab.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 mt-3 text-sm text-blue-400 hover:text-blue-300 transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Visit Website</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Papers Section */}
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-500" />
            <h2 className="text-lg font-semibold text-white">
              Published Papers
            </h2>
          </div>
          {papers && papers.length > 0 && (
            <span className="text-sm text-ig-secondary">
              {papers.length}+ papers
            </span>
          )}
        </div>

        {papersLoading && papers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-ig-secondary">
            <Loader2 className="w-8 h-8 animate-spin mb-4" />
            <p className="text-sm">Loading papers...</p>
          </div>
        ) : papers && papers.length > 0 ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {papers.map(
                (paper: {
                  id: number;
                  title: string;
                  primary_category?: { code: string };
                  authors: string;
                  published_date?: string;
                  url: string;
                  post_id?: number;
                  post_image_url?: string;
                }) => (
                  <PaperGridItem
                    key={paper.id}
                    title={paper.title}
                    category={paper.primary_category?.code || "Research"}
                    authors={paper.authors}
                    publishedDate={paper.published_date}
                    url={paper.url}
                    postId={paper.post_id}
                    imageUrl={paper.post_image_url}
                  />
                ),
              )}
            </div>

            {/* Sentinel element for infinite scroll */}
            <div
              ref={observerTarget}
              className="h-4 w-full flex justify-center py-4 mt-4"
            >
              {isFetchingNextPage && (
                <Loader2 className="w-6 h-6 animate-spin text-ig-secondary" />
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-ig-secondary bg-ig-elevated rounded-xl border border-ig-stroke">
            <FileText className="w-12 h-12 mb-4 text-ig-secondary/50" />
            <p className="text-base font-medium mb-1">No papers yet</p>
            <p className="text-sm text-ig-secondary/70">
              This lab hasn&apos;t published any papers yet.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
