import React from "react";
import { motion } from "framer-motion";
import { Download, Share2 } from "lucide-react";
import { FORMAT_DURATION } from "../../data/constants";
import { Track } from "../../types/music";

interface MusicReceiptSlideProps {
  listenerName: string;
  totalMinutes: number;
  totalPlays: number;
  topArtistName: string;
  topTracks: { track: Track; plays: number }[];
  isId: boolean;
  onDownloadPng: () => Promise<void>;
  onSharePng: () => Promise<void>;
}

const BARCODE_PATTERN = [
  2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 1, 2, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2, 1, 3, 1, 1, 2, 1, 2, 2, 1, 3,
];

/**
 * Slide Nota Musik / Struk Thermal Kasir bergaya editorial arsip
 * dengan animasi Thermal Printer Reveal (meluncur turun + stagger item).
 */
export const MusicReceiptSlide: React.FC<MusicReceiptSlideProps> = ({
  listenerName,
  totalMinutes,
  totalPlays,
  topArtistName,
  topTracks,
  isId,
  onDownloadPng,
  onSharePng,
}) => {
  const dateLabel = new Intl.DateTimeFormat(isId ? "id-ID" : "en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
    .format(new Date())
    .toUpperCase();

  return (
    <div className="w-full h-full flex flex-col items-center justify-center px-5 pt-16 pb-6 overflow-y-auto no-scrollbar">
      {/* Printer Slot Top Bar */}
      <div className="w-full max-w-[332px] h-2.5 rounded-full bg-neutral-800 border border-white/15 mb-[-5px] relative z-20 shrink-0" />

      {/* Thermal Paper Receipt */}
      <motion.div
        initial={{ clipPath: "inset(0 0 100% 0)", y: -18 }}
        animate={{ clipPath: "inset(0 0 0% 0)", y: 0 }}
        transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
        className="w-full max-w-[312px] relative z-10 text-[#111110] shrink-0"
        style={{ fontFamily: "'JetBrains Mono', 'IBM Plex Mono', monospace", willChange: "clip-path, transform" }}
      >
        <div className="receipt-zigzag-top" />

        <motion.div
          initial="hidden"
          animate="show"
          variants={{
            hidden: {},
            show: { transition: { staggerChildren: 0.06, delayChildren: 0.25 } },
          }}
          className="bg-white px-5 py-4 space-y-3"
        >
          {/* Header */}
          <motion.div
            variants={{ hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0 } }}
            className="text-center space-y-1 border-b border-dashed border-neutral-400 pb-3"
          >
            <p
              className="text-2xl leading-none tracking-tight text-[#111110]"
              style={{ fontFamily: "'Anton', 'Bebas Neue', sans-serif" }}
            >
              MELODRA
            </p>
            <p className="text-[10px] tracking-[0.2em] uppercase text-neutral-600">
              {isId ? "NOTA MUSIK · ARSIP 2026" : "MUSIC RECEIPT · 2026"}
            </p>
            <div className="flex items-center justify-between text-[10px] text-neutral-600 pt-1">
              <span>#MLD-2026</span>
              <span>{dateLabel}</span>
            </div>
          </motion.div>

          {/* Listener */}
          <motion.div
            variants={{ hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0 } }}
            className="flex items-center justify-between text-[10px] uppercase border-b border-dashed border-neutral-300 pb-2"
          >
            <span className="text-neutral-500">{isId ? "PENDENGAR" : "LISTENER"}</span>
            <span className="font-bold truncate max-w-[160px]">{listenerName || "MELODRA USER"}</span>
          </motion.div>

          {/* Top Tracks Table */}
          <div className="space-y-2 border-b border-dashed border-neutral-400 pb-3">
            <div className="flex items-center justify-between text-[9px] font-bold uppercase text-neutral-500 tracking-wider">
              <span>QTY &nbsp;TRACK</span>
              <span>DUR</span>
            </div>
            {(topTracks.length > 0 ? topTracks : []).map((item, idx) => (
              <motion.div
                key={item.track.id || idx}
                variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}
                className="flex items-start justify-between gap-2 text-[11px] leading-snug"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <span className="text-[10px] text-neutral-500 shrink-0 tabular-nums">
                    {String(idx + 1).padStart(2, "0")}x
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold uppercase truncate">{item.track.title}</p>
                    <p className="text-[9px] text-neutral-500 uppercase truncate">
                      {item.track.artist} · {item.plays}x
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-semibold tabular-nums shrink-0">
                  {FORMAT_DURATION(item.track.duration || 214)}
                </span>
              </motion.div>
            ))}
          </div>

          {/* Totals */}
          <motion.div
            variants={{ hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0 } }}
            className="space-y-1 text-[10px] uppercase border-b border-dashed border-neutral-400 pb-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-neutral-600">{isId ? "ARTIS UTAMA" : "TOP ARTIST"}</span>
              <span className="font-bold truncate max-w-[155px]">{topArtistName || "-"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-600">{isId ? "TOTAL PUTAR" : "TOTAL PLAYS"}</span>
              <span className="font-bold tabular-nums">{totalPlays.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between text-xs pt-1 border-t border-neutral-200">
              <span className="font-bold">{isId ? "SUBTOTAL MENIT" : "TOTAL MINUTES"}</span>
              <span className="font-bold tabular-nums">{totalMinutes.toLocaleString()} MIN</span>
            </div>
          </motion.div>

          {/* Decorative SVG Barcode */}
          <motion.div
            variants={{ hidden: { opacity: 0 }, show: { opacity: 1 } }}
            className="flex flex-col items-center gap-1 pt-0.5"
          >
            <svg width="208" height="36" viewBox="0 0 208 36" aria-hidden="true">
              {(() => {
                let x = 0;
                return BARCODE_PATTERN.map((w, i) => {
                  const barW = w * 2.1;
                  const fill = i % 2 === 0 ? "#111110" : "transparent";
                  const rect = <rect key={i} x={x} y={0} width={barW} height={36} fill={fill} />;
                  x += barW + 1.4;
                  return rect;
                });
              })()}
            </svg>
            <span className="text-[9px] tracking-[0.28em] text-neutral-500">
              2026 0402 9912 0026
            </span>
          </motion.div>
        </motion.div>

        <div className="receipt-zigzag-bottom" />
      </motion.div>

      {/* Action Buttons (Export & Share PNG) — ignored when capturing slide to PNG */}
      <div
        data-export-ignore="true"
        className="w-full max-w-[312px] grid grid-cols-2 gap-2 mt-4 shrink-0"
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void onDownloadPng();
          }}
          className="min-h-[44px] rounded-xl bg-[#C8F135] text-[#111110] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Download size={14} strokeWidth={2.5} />
          <span>{isId ? "Simpan PNG" : "Save PNG"}</span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void onSharePng();
          }}
          className="min-h-[44px] rounded-xl bg-[#F4F1EA] text-[#111110] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Share2 size={14} strokeWidth={2.5} />
          <span>{isId ? "Bagikan" : "Share"}</span>
        </button>
      </div>
    </div>
  );
};
