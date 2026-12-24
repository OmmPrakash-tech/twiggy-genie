"use client";

import { useEffect, useState } from "react";

const foodImages = [
  "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1200&q=85",
];

export default function HeroCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveIndex((current) => (current + 1) % foodImages.length);
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="relative mx-auto w-full max-w-xl">
      <div className="absolute -inset-5 rounded-[40px] bg-orange-500/[0.12] blur-[65px]" />

      <div className="relative aspect-[4/4.2] overflow-hidden rounded-[32px] border border-white/10 bg-[#17171D] shadow-2xl">
        {foodImages.map((image, index) => (
          <div
            key={image}
            aria-hidden="true"
            className={`absolute inset-0 bg-cover bg-center transition-all duration-1000 ease-in-out ${
              activeIndex === index
                ? "scale-100 opacity-100"
                : "scale-110 opacity-0"
            }`}
            style={{ backgroundImage: `url("${image}")` }}
          />
        ))}

        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-black/20" />

        <div className="absolute left-5 top-5 rounded-full border border-white/15 bg-black/50 px-4 py-2 text-xs font-semibold backdrop-blur-lg">
          ✦ Made for food lovers
        </div>

        <div className="absolute bottom-7 left-6 right-6">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-orange-300">
            DISCOVER SOMETHING DELICIOUS
          </p>

          <h2 className="mt-3 text-3xl font-bold sm:text-4xl">
            Your next craving
            <br />
            starts here.
          </h2>

          <p className="mt-3 text-sm text-gray-300">
            Good food. Great choices. Smarter experiences.
          </p>

          <div className="mt-6 flex items-center gap-2">
            {foodImages.map((_, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`Show food image ${index + 1}`}
                aria-pressed={activeIndex === index}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  activeIndex === index
                    ? "w-8 bg-orange-400"
                    : "w-3 bg-white/40 hover:bg-white/80"
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="absolute -bottom-5 -left-3 rounded-2xl border border-white/10 bg-[#19191F]/95 p-4 shadow-xl backdrop-blur-xl sm:-left-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-500/15 text-xl text-orange-400">
            ✦
          </div>

          <div>
            <p className="text-xs text-gray-400">Your AI companion</p>
            <p className="mt-1 text-sm font-bold">
              What are you craving?
            </p>
          </div>

          <span className="ml-2 h-2 w-2 rounded-full bg-green-400" />
        </div>
      </div>
    </div>
  );
}
