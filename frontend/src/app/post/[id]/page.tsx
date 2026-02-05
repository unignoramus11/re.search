"use client";

import { useQuery } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { api, Post } from "@/lib/api";
import { FeedPost } from "@/components/feed/FeedPost";
import { ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";

export default function PostPage() {
  const params = useParams();
  const router = useRouter();
  const postId = params.id as string;

  const {
    data: post,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["post", postId],
    queryFn: () => api.feed.getPostById(parseInt(postId)),
    enabled: !!postId,
  });

  // Adapter function to prepare images
  const getImages = (post: Post | undefined) => {
    if (!post) return [];
    try {
      if (post.slides && typeof post.slides === "string") {
        const slidesData = JSON.parse(post.slides);
        return slidesData.map(
          (slide: { image_url?: string }) => slide.image_url || "",
        );
      } else if (post.image_url) {
        return [post.image_url];
      }
    } catch {
      if (post.image_url) {
        return [post.image_url];
      }
    }
    return [];
  };

  // Adapter function to get tags
  const getTags = (post: Post | undefined) => {
    if (!post) return ["Research"];
    try {
      if (post.paper?.categories && typeof post.paper.categories === "string") {
        const cats = JSON.parse(post.paper.categories);
        return cats.slice(0, 3);
      } else if (post.paper?.lab?.field_of_study) {
        return [post.paper.lab.field_of_study];
      }
    } catch {
      if (post.paper?.lab?.field_of_study) {
        return [post.paper.lab.field_of_study];
      }
    }
    return ["Research"];
  };

  return (
    <div className="bg-black" style={{ minHeight: "100dvh" }}>
      {/* Header */}
      <motion.header
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="sticky top-0 z-50 flex items-center h-14 px-4 bg-black/80 backdrop-blur-xl border-b border-white/10"
      >
        <button
          onClick={() => router.push("/")}
          className="p-2 -ml-2 hover:bg-white/10 rounded-full transition-colors"
        >
          <ArrowLeft className="w-6 h-6 text-white" />
        </button>
        <h1 className="ml-4 text-[17px] font-semibold text-white">Post</h1>
      </motion.header>

      {/* Content */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.1 }}
      >
        {isLoading && (
          <div className="flex justify-center items-center h-[60vh]">
            <div className="animate-spin w-8 h-8 border-2 border-white/20 border-t-white rounded-full" />
          </div>
        )}

        {error && (
          <div className="flex flex-col items-center justify-center h-[60vh] text-center px-6">
            <p className="text-red-400 text-lg font-medium mb-2">
              Post not found
            </p>
            <p className="text-white/50 text-sm">
              The post you&apos;re looking for doesn&apos;t exist or has been
              removed.
            </p>
            <button
              onClick={() => router.push("/")}
              className="mt-6 px-6 py-2.5 bg-white text-black font-semibold rounded-lg hover:bg-white/90 transition-colors"
            >
              Go to Feed
            </button>
          </div>
        )}

        {post && (
          <FeedPost
            postId={post.id}
            author={{
              name: post.author?.username || "Researcher",
              avatar: post.author?.profile_pic,
              lab: post.paper?.lab?.name || "IIIT Lab",
              labLogo: post.paper?.lab?.image_url,
            }}
            title={post.paper?.title || "Research Update"}
            description={post.content}
            images={getImages(post)}
            slides={post.slides}
            likes={post.like_count || 0}
            comments={0}
            tags={getTags(post)}
            paperUrl={post.paper?.url}
            isDetailView={true}
            relatedReelId={post.relatedReelId}
            relatedPodcastId={post.relatedPodcastId}
          />
        )}
      </motion.div>
    </div>
  );
}
