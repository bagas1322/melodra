export interface ExtractedPalette {
  primary: string;
  secondary: string;
}

const FALLBACK_PALETTE: ExtractedPalette = {
  primary: "#2C3A47",
  secondary: "#12171D",
};

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
  );
}

function darken(r: number, g: number, b: number, factor: number): string {
  return rgbToHex(r * factor, g * factor, b * factor);
}

export async function extractCoverPalette(imageUrl: string): Promise<ExtractedPalette> {
  if (!imageUrl) return FALLBACK_PALETTE;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const size = 24;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(FALLBACK_PALETTE);
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let count = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          // Skip extreme near-white/near-black pixels so extracted color keeps character.
          if (lum > 235 || lum < 18) continue;
          rSum += r;
          gSum += g;
          bSum += b;
          count += 1;
        }

        if (count === 0) return resolve(FALLBACK_PALETTE);
        const rAvg = rSum / count;
        const gAvg = gSum / count;
        const bAvg = bSum / count;

        resolve({
          primary: darken(rAvg, gAvg, bAvg, 0.72),
          secondary: darken(rAvg, gAvg, bAvg, 0.34),
        });
      } catch {
        resolve(FALLBACK_PALETTE);
      }
    };
    img.onerror = () => resolve(FALLBACK_PALETTE);
    img.src = imageUrl;
  });
}
