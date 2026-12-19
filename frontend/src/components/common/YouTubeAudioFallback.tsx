import React from "react";
import { youtubeIframeEngine } from "../../services/youtubeIframeEngine";

/**
 * Container tersembunyi untuk fallback YouTube IFrame Player API.
 * Seluruh kontrol visual tetap menggunakan antarmuka Melodra.
 */
export const YouTubeAudioFallback: React.FC = () => {
  return (
    <div
      id={youtubeIframeEngine.containerId}
      aria-hidden="true"
      className="w-0 h-0 opacity-0 pointer-events-none fixed -bottom-10 -left-10 overflow-hidden"
    />
  );
};
