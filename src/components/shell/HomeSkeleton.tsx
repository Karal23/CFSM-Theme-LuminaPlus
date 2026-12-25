import { memo } from "react";

export const HomeSkeleton = memo(function HomeSkeleton() {
  return (
    <div className="home-skeleton-container motion-safe:animate-pulse" aria-hidden="true">
      <div className="mb-4 h-11 w-24 rounded-xl bg-(--surface)" />
      <div className="h-56 rounded-(--curve) bg-(--surface) min-[721px]:h-32" />
      <div className="mt-6 mb-3 flex items-center justify-between">
        <div className="h-7 w-20 rounded-lg bg-(--surface)" />
        <div className="h-11 w-44 rounded-full bg-(--surface)" />
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(344px,100%),1fr))] gap-4 xl:gap-5">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="grid gap-5 rounded-(--curve) bg-(--surface) p-5">
            <div className="flex h-11 items-center justify-between">
              <div className="h-5 w-28 rounded-lg bg-(--chip-bg)" />
              <div className="h-4 w-16 rounded-lg bg-(--chip-bg)" />
            </div>
            {[0, 1, 2].map((slot) => (
              <div key={slot} className="flex h-6 items-center justify-between">
                <div className="h-3 w-20 rounded bg-(--chip-bg)" />
                <div className="h-3 w-24 rounded bg-(--chip-bg)" />
              </div>
            ))}
            <div className="mt-5 h-1.5 rounded-full bg-(--chip-bg)" />
            <div className="h-4 w-36 rounded bg-(--chip-bg)" />
            <div className="h-6 rounded-lg bg-(--chip-bg)" />
          </div>
        ))}
      </div>
    </div>
  );
});
