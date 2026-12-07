import {ResilientImage} from "@/components/ui/resilient-image";
import { useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useMediaUrls } from "@/lib/media";

interface MediaGridProps {
  media: string[];
  videoUrls?: string[] | undefined;
}

/** Renders post images in an X-style grid with a full-screen lightbox. */
export function MediaGrid({ media, videoUrls=[] }: MediaGridProps) {
  const urls = useMediaUrls(media);
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  if (media.length === 0) return null;

  return (
    <>
      <div
        className={`mt-3 grid gap-0.5 overflow-hidden rounded-2xl border border-border ${getGridClass(media.length)}`}
      >
        {urls.map((url, i) => videoUrls.includes(media[i] ?? "") ? (
          <div key={i} className="bg-black">
            {url && <video aria-label="Post video" src={url} controls playsInline preload="metadata" className="w-full max-h-[65vh] object-contain" />}
          </div>
        ) : (
          <button
            key={i}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setOpenIndex(i);
            }}
            className={`relative overflow-hidden bg-muted ${media.length === 1 ? "aspect-video" : "h-full min-h-32"}`}
          >
            {url ? (
              <ResilientImage src={url} alt={`Post image ${i + 1}`} loading="lazy" className="h-full w-full object-cover" fallback={<span className="flex h-full items-center justify-center p-3 text-sm text-muted-foreground">Image unavailable</span>}/>
            ) : (
              <div className="h-full w-full animate-pulse bg-muted" />
            )}
          </button>
        ))}
      </div>

      <Dialog open={openIndex !== null} onOpenChange={(open) => !open && setOpenIndex(null)}>
        <DialogContent className="max-w-4xl border-0 bg-transparent p-0 shadow-none">
          <DialogTitle className="sr-only">Post image</DialogTitle>
          {openIndex !== null && urls[openIndex] && (
            <ResilientImage
              src={urls[openIndex]}
              alt={`Post image ${openIndex + 1} enlarged`}
              className="max-h-[85vh] w-full rounded-xl object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function getGridClass(count: number) {
  if (count === 1) return "grid-cols-1";
  if (count === 2) return "grid-cols-2 grid-rows-1";
  if (count === 3) return "grid-cols-2 grid-rows-2 [&>*:first-child]:row-span-2";
  return "grid-cols-2 grid-rows-2";
}
