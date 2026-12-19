import React from "react";

interface VinylCDProps {
  cover: string;
  title: string;
  isPlaying: boolean;
}

export const VinylCD: React.FC<VinylCDProps> = ({ cover, title, isPlaying }) => {
  return (
    <div className="relative w-full max-w-[340px] aspect-square flex items-center justify-center select-none">
      {/* Subtle rotating vinyl/CD disc */}
      <div
        className={`relative w-[92%] h-[92%] rounded-full border-2 shadow-2xl flex items-center justify-center vinyl-disc-spin ${
          isPlaying ? "" : "vinyl-disc-paused"
        }`}
        style={{
          backgroundColor: "#141413",
          borderColor: "#2C2C28",
          boxShadow: "0 20px 44px rgba(0,0,0,0.45)",
        }}
      >
        {/* Concentric subtle vinyl grooves */}
        <div
          className="absolute inset-4 rounded-full border pointer-events-none"
          style={{ borderColor: "rgba(255,255,255,0.06)" }}
        />
        <div
          className="absolute inset-9 rounded-full border pointer-events-none"
          style={{ borderColor: "rgba(255,255,255,0.05)" }}
        />
        <div
          className="absolute inset-14 rounded-full border pointer-events-none"
          style={{ borderColor: "rgba(255,255,255,0.05)" }}
        />

        {/* Center album cover label */}
        <div
          className="relative w-[42%] h-[42%] rounded-full overflow-hidden border-4 flex items-center justify-center"
          style={{ borderColor: "#232320", backgroundColor: "var(--surface)" }}
        >
          {cover && (
            <img src={cover} alt={title} className="w-full h-full object-cover" draggable={false} />
          )}
          <span
            className="absolute w-3.5 h-3.5 rounded-full border-2"
            style={{ backgroundColor: "var(--bg)", borderColor: "#2C2C28" }}
          />
        </div>
      </div>

      {/* Minimal turntable tonearm */}
      <div
        className="absolute top-3 right-3 origin-top-right pointer-events-none transition-transform duration-500 ease-out"
        style={{
          transform: isPlaying ? "rotate(18deg)" : "rotate(0deg)",
        }}
      >
        <div
          className="w-6 h-6 rounded-full border-2 flex items-center justify-center"
          style={{ backgroundColor: "var(--surface-raised)", borderColor: "var(--border)" }}
        >
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "var(--text-secondary)" }} />
        </div>
        <div
          className="w-1 h-28 mx-auto -mt-1 rounded-full"
          style={{ backgroundColor: "var(--text-secondary)", opacity: 0.75 }}
        />
        <div
          className="w-3 h-5 mx-auto -mt-1 rounded-sm"
          style={{ backgroundColor: "var(--accent)" }}
        />
      </div>
    </div>
  );
};
