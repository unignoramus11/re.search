"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import Image from "next/image";

interface CarouselSlide {
  type: string;
  text: string;
  image_url: string;
}

interface CarouselProps {
  slides: CarouselSlide[];
  showIndicators?: boolean;
  priority?: boolean; // If true, eager load all images. If false, lazy load based on current index.
}

export function Carousel({ slides, showIndicators = true, priority = false }: CarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [containerWidth, setContainerWidth] = useState(0);
  
  // Track which images have been loaded
  const [loadedIndices, setLoadedIndices] = useState<Set<number>>(() => {
    // Always load the first slide initially
    return priority ? new Set(slides.map((_, i) => i)) : new Set([0]);
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const startXRef = useRef(0);
  const currentXRef = useRef(0);

  // Lazy loading logic
  useEffect(() => {
    Promise.resolve().then(() => {
      setLoadedIndices((prev) => {
      const next = new Set(prev);
      
      // Always load the first slide (cover)
      next.add(0);

      // If priority (in view), load a window around current index
      // Pre-load 2 slides ahead for smooth swiping
      // Keep 1 slide behind for backward navigation
      if (priority) {
        const start = Math.max(0, currentIndex - 1);
        const end = Math.min(slides.length - 1, currentIndex + 2);
        
        for (let i = start; i <= end; i++) {
          next.add(i);
        }
      }
      // If not priority, we just stick with 0 (already added) 
      // or whatever was previously loaded.
      
      if (next.size === prev.size) return prev;
      return next;
    });
    });
  }, [currentIndex, priority, slides.length]);

  const updateWidth = useCallback(() => {
    if (containerRef.current) {
      setContainerWidth(containerRef.current.offsetWidth);
    }
  }, []);

  useEffect(() => {
    updateWidth();
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, [updateWidth]);

  const goToSlide = useCallback(
    (index: number) => {
      const clampedIndex = Math.max(0, Math.min(index, slides.length - 1));
      setCurrentIndex(clampedIndex);
      setDragOffset(0);
    },
    [slides.length],
  );

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    setIsDragging(true);
    startXRef.current = e.touches[0].clientX;
    currentXRef.current = e.touches[0].clientX;
  }, []);

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (!isDragging) return;
      currentXRef.current = e.touches[0].clientX;
      const diff = currentXRef.current - startXRef.current;
      setDragOffset(diff);
    },
    [isDragging],
  );

  const handleTouchEnd = useCallback(() => {
    if (!isDragging) return;
    setIsDragging(false);

    const width = containerWidth || window.innerWidth;
    const threshold = width * 0.15;
    const diff = currentXRef.current - startXRef.current;

    if (diff < -threshold && currentIndex < slides.length - 1) {
      // Swiped left - go to next
      setCurrentIndex(currentIndex + 1);
    } else if (diff > threshold && currentIndex > 0) {
      // Swiped right - go to previous
      setCurrentIndex(currentIndex - 1);
    }

    setDragOffset(0);
  }, [isDragging, currentIndex, slides.length, containerWidth]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    setIsDragging(true);
    startXRef.current = e.clientX;
    currentXRef.current = e.clientX;
  }, []);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isDragging) return;
      currentXRef.current = e.clientX;
      const diff = currentXRef.current - startXRef.current;
      setDragOffset(diff);
    },
    [isDragging],
  );

  const handleMouseUp = useCallback(() => {
    if (!isDragging) return;
    setIsDragging(false);

    const width = containerWidth || window.innerWidth;
    const threshold = width * 0.15;
    const diff = currentXRef.current - startXRef.current;

    if (diff < -threshold && currentIndex < slides.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else if (diff > threshold && currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }

    setDragOffset(0);
  }, [isDragging, currentIndex, slides.length, containerWidth]);

  const handleMouseEnter = useCallback(() => {
    setIsHovered(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
    if (isDragging) {
      handleMouseUp();
    }
  }, [isDragging, handleMouseUp]);

  // Keyboard navigation support on hover
  useEffect(() => {
    if (!isHovered) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goToSlide(currentIndex - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goToSlide(currentIndex + 1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isHovered, currentIndex, goToSlide]);

  // Horizontal scroll support (Trackpad/Mouse Wheel)
  const lastScrollTimeRef = useRef(0);
  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      // Prevent default to stop page swipe navigation if supported by browser
      // and only if we are scrolling horizontally
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        // e.preventDefault(); // React synthetic events might not support this reliably for passive listeners, but standard practice
      } else {
        return; // Vertical scroll, ignore
      }

      const now = Date.now();
      const SCROLL_COOLDOWN = 500; // ms

      if (now - lastScrollTimeRef.current < SCROLL_COOLDOWN) return;

      const threshold = 20; // Sensitivity

      if (e.deltaX > threshold && currentIndex < slides.length - 1) {
        // Scroll right -> Next slide
        setCurrentIndex((prev) => prev + 1);
        lastScrollTimeRef.current = now;
      } else if (e.deltaX < -threshold && currentIndex > 0) {
        // Scroll left -> Prev slide
        setCurrentIndex((prev) => prev - 1);
        lastScrollTimeRef.current = now;
      }
    },
    [currentIndex, slides.length],
  );

  if (!slides || slides.length === 0) {
    return (
      <div className="w-full aspect-square bg-neutral-900 flex items-center justify-center">
        <p className="text-white/40 text-sm">No slides available</p>
      </div>
    );
  }

  const translateX =
    -currentIndex * 100 + (dragOffset / (containerWidth || 375)) * 100;

  return (
    <div className="w-full select-none">
      {/* Main Carousel Container */}
      <div
        ref={containerRef}
        className="relative w-full aspect-square overflow-hidden bg-black touch-pan-y"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}

        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        onMouseEnter={handleMouseEnter}
        onWheel={handleWheel}
      >
        <div
          className="flex h-full"
          style={{
            width: `${slides.length * 100}%`,
            transform: `translateX(${translateX / slides.length}%)`,
            transition: isDragging
              ? "none"
              : "transform 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)",
          }}
        >
          {slides.map((slide, index) => (
            <div
              key={index}
              className="relative h-full overflow-hidden"
              style={{ width: `${100 / slides.length}%` }}
            >
              {/* Background Image - Lazy Loaded */}
              {loadedIndices.has(index) && (
                <Image
                  src={slide.image_url}
                  alt={slide.text}
                  fill
                  className="object-cover"
                  draggable={false}
                  unoptimized
                />
              )}

              {/* Gradient Overlay for text readability */}
              {/* <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" /> */}

              {/* Slide Counter */}
              {slides.length > 1 && (
                <div className="absolute top-4 right-4 z-10">
                  <span className="px-3 py-1.5 bg-black/50 backdrop-blur-md text-white text-[12px] font-medium rounded-full">
                    {index + 1}/{slides.length}
                  </span>
                </div>
              )}

              {/* Slide Text Content */}
              {/* <div className="absolute bottom-0 left-0 right-0 p-5 z-10">
                <p className="text-white text-[17px] font-semibold leading-snug drop-shadow-lg line-clamp-4">
                  {slide.text}
                </p>
              </div> */}
            </div>
          ))}
        </div>

        {/* Slide Indicators (positioned inside image, Instagram style) */}
        {showIndicators && slides.length > 1 && (
          <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-1.5 z-20">
            {slides.map((_, index) => (
              <button
                key={index}
                onClick={() => goToSlide(index)}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-300",
                  index === currentIndex
                    ? "w-6 bg-white"
                    : "w-1.5 bg-white/40 hover:bg-white/60",
                )}
                aria-label={`Go to slide ${index + 1}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
