"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * The sheet photo as a button: a tap opens it big and whole (no crop) in its own modal <dialog>, above the sheet.
 * Esc, the close button or a tap anywhere closes only the photo; the sheet stays open.
 */
export function PhotoZoom({ name, imageUrl, children }: { name: string; imageUrl: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (open && d && !d.open) d.showModal();
  }, [open]);

  const close = () => {
    ref.current?.close();
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        aria-label="Ver foto en grande"
        onClick={() => setOpen(true)}
        className="block size-full cursor-zoom-in focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600"
      >
        {children}
      </button>
      {open ? (
        <dialog
          ref={ref}
          aria-label={`Foto de ${name}`}
          // React bubbles these through the component tree: they must never reach the sheet's own <dialog> handlers.
          onClose={(e) => {
            e.stopPropagation();
            setOpen(false);
          }}
          onCancel={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            close();
          }}
          className="m-0 size-full max-h-none max-w-none cursor-zoom-out bg-black/90 p-0 backdrop:bg-black/60"
        >
          <div className="flex size-full items-center justify-center p-3 md:p-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl} alt={name} width={800} height={600} decoding="async" className="max-h-full max-w-full object-contain" />
          </div>
          <button
            type="button"
            aria-label="Cerrar foto"
            onClick={(e) => {
              e.stopPropagation();
              close();
            }}
            className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-full bg-white/90 text-2xl font-bold leading-none text-ink shadow"
          >
            ×
          </button>
        </dialog>
      ) : null}
    </>
  );
}
