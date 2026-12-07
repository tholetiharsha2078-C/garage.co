'use client';

import * as React from 'react';
import { Camera, Film, ImageIcon, Loader2, X } from 'lucide-react';
import { isVideoMediaUrl, validateMediaFile } from '@/lib/workshop';
import { Button } from '@/components/ui/button';

interface MediaGalleryProps {
  urls: string[];
  emptyText: string;
  addButtonText?: string;
  onUploadFiles?: (files: File[]) => Promise<void>;
}

export function MediaGallery({
  urls,
  emptyText,
  addButtonText,
  onUploadFiles,
}: MediaGalleryProps) {
  const [lightboxUrl, setLightboxUrl] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!lightboxUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxUrl(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxUrl]);

  const handleFileChange = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || !onUploadFiles) return;
    setUploadError(null);

    const validFiles: File[] = [];
    for (const file of Array.from(fileList)) {
      const err = validateMediaFile(file);
      if (err) {
        setUploadError(err);
      } else {
        validFiles.push(file);
      }
    }

    if (validFiles.length === 0) return;

    setUploading(true);
    try {
      await onUploadFiles(validFiles);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Failed to upload media.'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-3">
      {onUploadFiles && addButtonText && (
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            multiple
            className="hidden"
            onChange={(e) => {
              void handleFileChange(e.target.files);
              e.target.value = '';
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Camera className="h-4 w-4 text-primary" />
            )}
            <span>{addButtonText}</span>
          </Button>
        </div>
      )}

      {uploadError && (
        <p className="text-xs font-medium text-destructive">{uploadError}</p>
      )}

      {urls.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border px-4 py-8 text-center">
          <ImageIcon className="mb-2 h-6 w-6 text-muted-foreground" />
          <p className="text-xs text-muted-foreground">{emptyText}</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
          {urls.map((url, idx) => {
            const isVideo = isVideoMediaUrl(url);
            return (
              <button
                key={`${url}-${idx}`}
                type="button"
                onClick={() => setLightboxUrl(url)}
                className="group relative aspect-square overflow-hidden rounded-xl border border-border bg-muted focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer"
              >
                {isVideo ? (
                  <div className="relative h-full w-full">
                    <video
                      src={url}
                      className="h-full w-full object-cover"
                      muted
                    />
                    <span className="absolute bottom-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white">
                      <Film className="h-3.5 w-3.5" />
                    </span>
                  </div>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={url}
                    alt={`Vehicle media ${idx + 1}`}
                    className="h-full w-full object-cover transition-transform group-hover:scale-105"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Close preview"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            className="max-h-[88vh] max-w-4xl overflow-hidden rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {isVideoMediaUrl(lightboxUrl) ? (
              <video
                src={lightboxUrl}
                controls
                autoPlay
                className="max-h-[85vh] w-auto rounded-2xl"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={lightboxUrl}
                alt="Expanded vehicle media"
                className="max-h-[85vh] w-auto rounded-2xl object-contain"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
