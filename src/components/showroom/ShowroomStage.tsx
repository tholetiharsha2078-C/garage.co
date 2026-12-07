'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { CarFront, Sparkles } from 'lucide-react';
import type { Preset3dModel } from '@/types/database';
import type { CameraPresetId } from './VehicleModels';
import type { ModelSourceMode } from './RealVehicleModel';

const ShowroomCanvas = dynamic(() => import('./ShowroomCanvas'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#04060b] text-zinc-400">
      <div className="relative flex h-16 w-16 items-center justify-center rounded-full border border-[#ff1e56]/40 bg-[#ff1e56]/10 shadow-[0_0_24px_rgba(255,30,86,0.3)]">
        <Sparkles className="h-7 w-7 animate-pulse text-[#ff1e56]" />
      </div>
      <p className="mt-4 font-mono text-xs uppercase tracking-[0.26em] text-zinc-300">
        Loading Motorsport Bay...
      </p>
    </div>
  ),
});

interface WebGLErrorBoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends React.Component<
  { children: React.ReactNode; colorHex: string },
  WebGLErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode; colorHex: string }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): WebGLErrorBoundaryState {
    return { hasError: true };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#090c14] to-[#04060b] p-6 text-center">
          <div
            className="flex h-24 w-24 items-center justify-center rounded-full border border-white/10 shadow-2xl"
            style={{
              background: `radial-gradient(circle, ${this.props.colorHex}33 0%, transparent 70%)`,
            }}
          >
            <CarFront className="h-11 w-11 text-white" />
          </div>
          <p className="mt-4 font-mono text-xs uppercase tracking-[0.22em] text-zinc-300">
            Garage.co Digital Bay
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Interactive 3D view paused (hardware graphics unavailable on this browser).
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

export function ShowroomStage({
  preset,
  colorHex,
  cameraPreset,
  autoRotate,
  interactive = true,
  onModelSourceChange,
}: {
  preset: Preset3dModel;
  colorHex: string;
  cameraPreset: CameraPresetId;
  autoRotate: boolean;
  interactive?: boolean;
  onModelSourceChange?: (source: ModelSourceMode) => void;
}) {
  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-[#04060b] ${
        interactive ? '' : 'pointer-events-none touch-pan-y'
      }`}
    >
      <WebGLErrorBoundary colorHex={colorHex}>
        <ShowroomCanvas
          preset={preset}
          colorHex={colorHex}
          cameraPreset={cameraPreset}
          autoRotate={autoRotate}
          onModelSourceChange={onModelSourceChange}
        />
      </WebGLErrorBoundary>
    </div>
  );
}
