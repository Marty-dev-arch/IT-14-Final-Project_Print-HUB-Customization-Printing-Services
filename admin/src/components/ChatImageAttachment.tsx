import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, X } from 'lucide-react';

function getImageFileName(src: string): string {
  const mimeType = src.match(/^data:(image\/[^;,]+)/i)?.[1]?.toLowerCase();
  const extension = mimeType?.slice('image/'.length).replace('jpeg', 'jpg').replace(/[^a-z0-9]/g, '');
  return `rj-print-hub-chat-image.${extension || 'jpg'}`;
}

export function ChatImageAttachment({ src, alt, downloadName }: { src: string; alt: string; downloadName?: string }) {
  const [viewerOpen, setViewerOpen] = useState(false);

  useEffect(() => {
    if (!viewerOpen) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setViewerOpen(false);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [viewerOpen]);

  return (
    <>
      <button
        type="button"
        onClick={() => setViewerOpen(true)}
        aria-label="View image full size"
        title="View image full size"
        className="block max-w-full cursor-zoom-in overflow-hidden rounded-xl border border-[#DCE8ED] bg-white text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0799bf]"
      >
        <img src={src} alt={alt} className="max-h-56 rounded-xl bg-white object-contain" />
      </button>
      {viewerOpen && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Image preview"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setViewerOpen(false)}
        >
          <div
            className="flex max-h-full w-full max-w-5xl flex-col items-center gap-3"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex w-full justify-end gap-2">
              <a
                href={src}
                download={downloadName || getImageFileName(src)}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-[#151515] shadow-lg hover:bg-[#F0FAFC]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Save image
              </a>
              <button
                type="button"
                onClick={() => setViewerOpen(false)}
                aria-label="Close image preview"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#151515] shadow-lg hover:bg-[#F0FAFC]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <img
              src={src}
              alt={alt}
              className="max-h-[calc(100dvh-6rem)] max-w-full rounded-xl object-contain shadow-2xl"
            />
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
