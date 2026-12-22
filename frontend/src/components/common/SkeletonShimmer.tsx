import React from "react";

interface SkeletonShimmerProps {
  className?: string;
}

/**
 * Reusable GPU-friendly horizontal shimmer skeleton loader.
 */
export const SkeletonShimmer: React.FC<SkeletonShimmerProps> = ({ className = "" }) => (
  <div
    aria-hidden="true"
    className={`skeleton-shimmer rounded-xl ${className}`}
  />
);

export const CardRowSkeleton: React.FC<{ count?: number }> = ({ count = 5 }) => (
  <div className="flex gap-3.5 overflow-hidden">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="w-[184px] sm:w-[214px] shrink-0 space-y-2.5">
        <SkeletonShimmer className="aspect-square w-full rounded-2xl" />
        <SkeletonShimmer className="h-3.5 w-3/4 rounded-md" />
        <SkeletonShimmer className="h-3 w-1/2 rounded-md" />
      </div>
    ))}
  </div>
);

export const TrackListSkeleton: React.FC<{ count?: number }> = ({ count = 5 }) => (
  <div className="space-y-3">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="flex items-center gap-3 p-1.5">
        <SkeletonShimmer className="w-11 h-11 rounded-lg shrink-0" />
        <div className="flex-1 space-y-2 min-w-0">
          <SkeletonShimmer className="h-3.5 w-2/3 rounded-md" />
          <SkeletonShimmer className="h-3 w-1/3 rounded-md" />
        </div>
        <SkeletonShimmer className="h-3 w-10 rounded-md shrink-0" />
      </div>
    ))}
  </div>
);
