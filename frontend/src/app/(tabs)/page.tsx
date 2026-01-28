"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { FeedPost } from "@/components/feed/FeedPost";
import { Stories } from "@/components/feed/Stories";
import { Header } from "@/components/Header";

export default function FeedPage() {
  const {
    data: posts,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["posts"],
    queryFn: () => api.feed.getPosts(),
  });

  return (
    <div className="flex flex-col min-h-full">
      <Header />

      <div className="flex-1">
        <Stories />

        {isLoading && (
          <div className="p-10 flex justify-center text-ig-secondary">
            <div className="animate-spin w-6 h-6 border-2 border-white border-t-transparent rounded-full" />
          </div>
        )}

        {error && (
          <div className="p-10 text-center text-ig-red">
            Failed to load feed.
          </div>
        )}

        {!isLoading && !error && posts && posts.length === 0 && (
          <div className="p-10 text-center text-ig-secondary">
            <p className="text-lg mb-2">No posts yet</p>
            <p className="text-sm">
              Check back later for new research updates!
            </p>
          </div>
        )}

        {posts && posts.length > 0 && (
          <div className="py-2">
            {posts.map((post: any) => {
              // Adapter to convert API response to FeedPost props
              let images = [];
              try {
                if (post.slides && typeof post.slides === "string") {
                  const slidesData = JSON.parse(post.slides);
                  images = slidesData.map((slide: any) => slide.image_url);
                } else if (post.image_url) {
                  images = [post.image_url];
                } else {
                  images = [
                    "https://images.unsplash.com/photo-1677442136019-21780ecad995?w=800&h=600&fit=crop",
                  ];
                }
              } catch {
                images = post.image_url
                  ? [post.image_url]
                  : [
                      "https://images.unsplash.com/photo-1677442136019-21780ecad995?w=800&h=600&fit=crop",
                    ];
              }

              let tags = ["Research"];
              try {
                if (
                  post.paper?.categories &&
                  typeof post.paper.categories === "string"
                ) {
                  const cats = JSON.parse(post.paper.categories);
                  tags = cats.slice(0, 3);
                } else if (post.paper?.lab?.field_of_study) {
                  tags = [post.paper.lab.field_of_study];
                }
              } catch {
                if (post.paper?.lab?.field_of_study) {
                  tags = [post.paper.lab.field_of_study];
                }
              }

              return (
                <FeedPost
                  key={post.id}
                  postId={post.id}
                  author={{
                    name: post.author?.username || "Researcher",
                    avatar: post.author?.profile_pic,
                    lab: post.paper?.lab?.name || "IIIT Lab",
                    labCode: post.paper?.lab?.code,
                    labLogo: post.paper?.lab?.image_url,
                  }}
                  title={post.paper?.title || "Update"}
                  description={post.content}
                  images={images}
                  slides={post.slides}
                  likes={post.like_count || 0}
                  comments={post.comments?.length || 0}
                  tags={tags}
                  paperUrl={post.paper?.url}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
