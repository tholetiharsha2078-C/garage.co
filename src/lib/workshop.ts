import type { SupabaseClient } from '@supabase/supabase-js';
import type { JobStatus, LanguageCode } from '@/types/database';
import type { TranslationDictionary } from '@/lib/i18n';

export function getJobStatusLabel(
  status: JobStatus,
  t: TranslationDictionary
): string {
  switch (status) {
    case 'checked_in':
      return t.statusCheckedIn;
    case 'estimate_sent':
      return t.statusEstimateSent;
    case 'approved':
      return t.statusApproved;
    case 'in_progress':
      return t.statusInProgress;
    case 'quality_check':
      return t.statusQualityCheck;
    case 'ready':
      return t.statusReady;
    case 'delivered':
      return t.statusDelivered;
  }
}

export const JOB_STATUS_ORDER: JobStatus[] = [
  'checked_in',
  'estimate_sent',
  'approved',
  'in_progress',
  'quality_check',
  'ready',
  'delivered',
];

export function normalizeRegNumber(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function cleanIndianPhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length === 12) {
    return digits;
  }
  if (digits.startsWith('0') && digits.length === 11) {
    return `91${digits.slice(1)}`;
  }
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

export function speechLocaleForLanguage(lang: LanguageCode): string {
  if (lang === 'hi') return 'hi-IN';
  if (lang === 'kn') return 'kn-IN';
  return 'en-IN';
}

export function isVideoMediaUrl(url: string): boolean {
  const lower = url.split('?')[0]?.toLowerCase() ?? '';
  return (
    lower.endsWith('.mp4') ||
    lower.endsWith('.mov') ||
    lower.endsWith('.webm') ||
    lower.endsWith('.m4v')
  );
}

export function formatElapsedTime(createdAt: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(createdAt).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function getStatusBadgeVariant(
  status: JobStatus
): 'default' | 'secondary' | 'amber' | 'emerald' | 'rose' | 'outline' {
  switch (status) {
    case 'checked_in':
      return 'secondary';
    case 'estimate_sent':
      return 'amber';
    case 'approved':
      return 'default';
    case 'in_progress':
      return 'rose';
    case 'quality_check':
      return 'amber';
    case 'ready':
      return 'emerald';
    case 'delivered':
      return 'outline';
  }
}

export function getIstTodayDateString(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function getIstTodayBoundsIso(): { startIso: string; endIso: string } {
  const istDate = getIstTodayDateString();
  const start = new Date(`${istDate}T00:00:00+05:30`);
  const end = new Date(`${istDate}T23:59:59.999+05:30`);
  return { startIso: start.toISOString(), endIso: end.toISOString() };
}

export function addMonthsToDate(startDateIso: string, months: number): string {
  const d = new Date(`${startDateIso}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 20 * 1024 * 1024;

export function validateMediaFile(file: File): string | null {
  const isVideo = file.type.startsWith('video/');
  const isImage = file.type.startsWith('image/');
  if (!isImage && !isVideo) {
    return `"${file.name}" is not a supported image or video file.`;
  }
  if (isImage && file.size > MAX_IMAGE_BYTES) {
    return `Image "${file.name}" exceeds the 5MB limit.`;
  }
  if (isVideo && file.size > MAX_VIDEO_BYTES) {
    return `Video "${file.name}" exceeds the 20MB limit.`;
  }
  return null;
}

export async function uploadAndAttachJobMedia({
  supabase,
  garageId,
  jobCardId,
  files,
}: {
  supabase: SupabaseClient;
  garageId: string;
  jobCardId: string;
  files: File[];
}): Promise<string[]> {
  if (files.length === 0) return [];

  const uploadedUrls: string[] = [];

  for (const file of files) {
    const validationErr = validateMediaFile(file);
    if (validationErr) {
      throw new Error(validationErr);
    }

    const extFromName = file.name.split('.').pop()?.toLowerCase();
    const ext =
      extFromName && /^[a-z0-9]{2,5}$/.test(extFromName)
        ? extFromName
        : file.type.startsWith('video/')
          ? 'mp4'
          : 'jpg';

    const path = `${garageId}/${jobCardId}/${crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('job-media')
      .upload(path, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type || undefined,
      });

    if (uploadError) {
      throw new Error(uploadError.message);
    }

    const { data: publicData } = supabase.storage
      .from('job-media')
      .getPublicUrl(path);

    if (publicData?.publicUrl) {
      uploadedUrls.push(publicData.publicUrl);
    }
  }

  if (uploadedUrls.length > 0) {
    const { error: rpcError } = await supabase.rpc('append_job_media', {
      p_job_card_id: jobCardId,
      p_urls: uploadedUrls,
    });

    if (rpcError) {
      throw new Error(rpcError.message);
    }
  }

  return uploadedUrls;
}
