import type { VehicleType } from '@/types/database';

export interface ServicePresetOption {
  label: string;
  mins: number;
  type: VehicleType;
}

export const SERVICE_PRESETS_2W: ServicePresetOption[] = [
  { label: 'Engine Oil & Filter', mins: 30, type: '2W' },
  { label: 'Brake Pad/Shoe', mins: 30, type: '2W' },
  { label: 'Chain Clean & Lube', mins: 45, type: '2W' },
  { label: 'General Periodic Service', mins: 90, type: '2W' },
  { label: 'Major Service / Clutch', mins: 180, type: '2W' },
];

export const SERVICE_PRESETS_4W: ServicePresetOption[] = [
  { label: 'Express Oil Service', mins: 45, type: '4W' },
  { label: 'Brake Service', mins: 75, type: '4W' },
  { label: 'AC Gas & Cooling', mins: 60, type: '4W' },
  { label: 'General Periodic Service', mins: 150, type: '4W' },
  { label: 'Major Repair / Clutch', mins: 300, type: '4W' },
];

export function getServicePresetsForType(
  vehicleType: VehicleType
): ServicePresetOption[] {
  return vehicleType === '2W' ? SERVICE_PRESETS_2W : SERVICE_PRESETS_4W;
}

export function formatIstTime(isoString: string): string {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatCountdownRemaining(
  etaIso: string | null | undefined,
  nowMs: number
): { overdue: boolean; label: string } {
  if (!etaIso) {
    return { overdue: false, label: '' };
  }
  const etaMs = new Date(etaIso).getTime();
  if (Number.isNaN(etaMs)) {
    return { overdue: false, label: '' };
  }
  const diffSecs = Math.floor((etaMs - nowMs) / 1000);
  if (diffSecs <= 0) {
    return { overdue: true, label: '0m 00s' };
  }
  const hrs = Math.floor(diffSecs / 3600);
  const mins = Math.floor((diffSecs % 3600) / 60);
  const secs = diffSecs % 60;
  const paddedSecs = String(secs).padStart(2, '0');
  if (hrs > 0) {
    return { overdue: false, label: `${hrs}h ${mins}m ${paddedSecs}s` };
  }
  return { overdue: false, label: `${mins}m ${paddedSecs}s` };
}
