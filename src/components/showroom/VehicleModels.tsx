'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { Preset3dModel } from '@/types/database';

export type CameraPresetId = 'hero' | 'front' | 'side' | 'rear';

export const SHOWROOM_COLORS = [
  { hex: '#e11d48', name: 'Crimson Corsa' },
  { hex: '#06b6d4', name: 'Electric Cyan' },
  { hex: '#f59e0b', name: 'Solar Amber' },
  { hex: '#10b981', name: 'Emerald GT' },
  { hex: '#f4f4f5', name: 'Pearl White' },
  { hex: '#18181b', name: 'Stealth Matte' },
  { hex: '#2563eb', name: 'Sapphire Blue' },
  { hex: '#a855f7', name: 'Midnight Violet' },
] as const;

export const SHOWROOM_PRESETS: {
  id: Preset3dModel;
  label: string;
  category: '2W' | '4W';
}[] = [
  { id: 'cruiser_bike', label: 'Cruiser', category: '2W' },
  { id: 'sports_bike', label: 'Superbike', category: '2W' },
  { id: 'scooter', label: 'Scooter', category: '2W' },
  { id: 'hatchback', label: 'Hatchback', category: '4W' },
  { id: 'sedan', label: 'Sedan', category: '4W' },
  { id: 'suv', label: 'SUV', category: '4W' },
];

export const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; position: [number, number, number]; target: [number, number, number] }
> = {
  hero: {
    label: 'Hero',
    position: [3.95, 1.28, 4.35],
    target: [0, 0.52, 0],
  },
  front: {
    label: 'Front',
    position: [4.55, 1.05, 0.35],
    target: [0.15, 0.56, 0],
  },
  side: {
    label: 'Side',
    position: [0.08, 1.08, 5.25],
    target: [0, 0.58, 0],
  },
  rear: {
    label: 'Rear / Top',
    position: [-3.65, 2.35, -3.45],
    target: [0, 0.52, 0],
  },
};

function useAutomotiveMaterials(colorHex: string) {
  return useMemo(() => {
    const isMatte = colorHex.toLowerCase() === '#18181b';
    const paint = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorHex),
      metalness: isMatte ? 0.35 : 0.85,
      roughness: isMatte ? 0.52 : 0.15,
      clearcoat: isMatte ? 0.14 : 1.0,
      clearcoatRoughness: isMatte ? 0.42 : 0.06,
      envMapIntensity: isMatte ? 0.95 : 1.6,
    });

    const glass = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#090d16'),
      metalness: 0.15,
      roughness: 0.05,
      transparent: true,
      opacity: 0.82,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.8,
    });

    const chrome = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e4e4e7'),
      metalness: 0.96,
      roughness: 0.12,
      envMapIntensity: 1.6,
    });

    const darkAlloy = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#27272a'),
      metalness: 0.85,
      roughness: 0.28,
    });

    const matteTrim = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#141418'),
      metalness: 0.2,
      roughness: 0.72,
    });

    const rubber = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0c0c0e'),
      metalness: 0.05,
      roughness: 0.88,
    });

    const leather = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1c1917'),
      metalness: 0.08,
      roughness: 0.68,
    });

    const headlight = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      emissive: new THREE.Color('#e0f2fe'),
      emissiveIntensity: 3.4,
      roughness: 0.1,
      toneMapped: false,
    });

    const taillight = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ff1e56'),
      emissive: new THREE.Color('#ff1e56'),
      emissiveIntensity: 3.2,
      roughness: 0.12,
      toneMapped: false,
    });

    const caliper = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e11d48'),
      metalness: 0.6,
      roughness: 0.25,
    });

    const goldAnodized = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#eab308'),
      metalness: 0.88,
      roughness: 0.22,
    });

    return {
      paint,
      glass,
      chrome,
      darkAlloy,
      matteTrim,
      rubber,
      leather,
      headlight,
      taillight,
      caliper,
      goldAnodized,
    };
  }, [colorHex]);
}

function CarWheel({
  position,
  radius = 0.34,
  width = 0.24,
  mats,
}: {
  position: [number, number, number];
  radius?: number;
  width?: number;
  mats: ReturnType<typeof useAutomotiveMaterials>;
}) {
  const spokeAngles = [0, 1.256, 2.513, 3.77, 5.026];
  return (
    <group position={position}>
      {/* Tire */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow material={mats.rubber}>
        <cylinderGeometry args={[radius, radius, width, 32]} />
      </mesh>
      {/* Sidewall rim lip */}
      <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.darkAlloy}>
        <cylinderGeometry args={[radius * 0.72, radius * 0.72, width + 0.01, 24]} />
      </mesh>
      {/* Brake rotor */}
      <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.chrome}>
        <cylinderGeometry args={[radius * 0.56, radius * 0.56, width * 0.5, 24]} />
      </mesh>
      {/* Spokes on both outer sides */}
      {[-1, 1].map((side) => (
        <group key={side} position={[0, 0, side * (width / 2 + 0.004)]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.chrome}>
            <cylinderGeometry args={[radius * 0.16, radius * 0.16, 0.025, 16]} />
          </mesh>
          {spokeAngles.map((angle, idx) => (
            <mesh
              key={idx}
              rotation={[0, 0, angle]}
              position={[
                Math.cos(angle) * radius * 0.36,
                Math.sin(angle) * radius * 0.36,
                0,
              ]}
              material={mats.chrome}
            >
              <boxGeometry args={[radius * 0.62, 0.042, 0.02]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Red Brake Caliper */}
      <mesh
        position={[radius * 0.32, radius * 0.22, position[2] >= 0 ? width * 0.25 : -width * 0.25]}
        material={mats.caliper}
      >
        <boxGeometry args={[0.11, 0.14, 0.08]} />
      </mesh>
    </group>
  );
}

function MotoWheel({
  position,
  radius = 0.33,
  width = 0.15,
  mats,
}: {
  position: [number, number, number];
  radius?: number;
  width?: number;
  mats: ReturnType<typeof useAutomotiveMaterials>;
}) {
  const spokes = [0, 1.047, 2.094, 3.141, 4.188, 5.235];
  return (
    <group position={position}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow material={mats.rubber}>
        <torusGeometry args={[radius * 0.78, width * 0.45, 16, 36]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.darkAlloy}>
        <cylinderGeometry args={[radius * 0.62, radius * 0.62, width * 0.6, 24]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.04]} material={mats.chrome}>
        <cylinderGeometry args={[radius * 0.48, radius * 0.48, 0.015, 24]} />
      </mesh>
      {spokes.map((angle, idx) => (
        <mesh key={idx} rotation={[0, 0, angle]} material={mats.chrome}>
          <boxGeometry args={[radius * 1.18, 0.025, 0.035]} />
        </mesh>
      ))}
      <mesh position={[radius * 0.34, 0.08, 0.045]} material={mats.caliper}>
        <boxGeometry args={[0.08, 0.1, 0.045]} />
      </mesh>
    </group>
  );
}

function CruiserBikeModel({ colorHex }: { colorHex: string }) {
  const mats = useAutomotiveMaterials(colorHex);
  return (
    <group position={[0, 0, 0]}>
      <MotoWheel position={[0.96, 0.34, 0]} radius={0.34} width={0.13} mats={mats} />
      <MotoWheel position={[-0.92, 0.32, 0]} radius={0.32} width={0.18} mats={mats} />

      {/* Tubular Frame & Engine Block */}
      <mesh position={[0.02, 0.48, 0]} castShadow material={mats.darkAlloy}>
        <boxGeometry args={[0.72, 0.38, 0.32]} />
      </mesh>
      <mesh position={[0.06, 0.56, 0]} rotation={[0, 0, 0.15]} castShadow material={mats.chrome}>
        <cylinderGeometry args={[0.14, 0.16, 0.34, 16]} />
      </mesh>
      {/* Twin Chrome Exhaust Pipes */}
      {[-0.19, 0.19].map((zPos) => (
        <mesh
          key={zPos}
          position={[-0.42, 0.28, zPos]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
          material={mats.chrome}
        >
          <cylinderGeometry args={[0.045, 0.038, 1.15, 16]} />
        </mesh>
      ))}

      {/* Sculpted Teardrop Fuel Tank */}
      <mesh
        position={[0.26, 0.86, 0]}
        rotation={[0, 0, -0.2]}
        scale={[1.45, 0.72, 0.85]}
        castShadow
        material={mats.paint}
      >
        <sphereGeometry args={[0.24, 28, 24]} />
      </mesh>

      {/* Cruiser Solo & Pillion Seat */}
      <mesh position={[-0.3, 0.71, 0]} rotation={[0, 0, 0.12]} castShadow material={mats.leather}>
        <boxGeometry args={[0.58, 0.12, 0.28]} />
      </mesh>
      <mesh position={[-0.68, 0.78, 0]} rotation={[0, 0, -0.2]} castShadow material={mats.leather}>
        <boxGeometry args={[0.3, 0.1, 0.22]} />
      </mesh>

      {/* Fenders */}
      <mesh
        position={[0.96, 0.52, 0]}
        rotation={[0, 0, -0.35]}
        material={mats.paint}
      >
        <cylinderGeometry args={[0.38, 0.38, 0.15, 20, 1, true, 0, Math.PI * 0.75]} />
      </mesh>
      <mesh
        position={[-0.92, 0.48, 0]}
        rotation={[0, 0, 0.65]}
        material={mats.paint}
      >
        <cylinderGeometry args={[0.36, 0.36, 0.2, 20, 1, true, 0, Math.PI * 0.8]} />
      </mesh>

      {/* Raked Front Forks */}
      {[-0.09, 0.09].map((zPos) => (
        <mesh
          key={zPos}
          position={[0.74, 0.68, zPos]}
          rotation={[0, 0, 0.38]}
          castShadow
          material={mats.chrome}
        >
          <cylinderGeometry args={[0.026, 0.026, 0.82, 12]} />
        </mesh>
      ))}

      {/* Wide Cruiser Handlebars */}
      <mesh position={[0.52, 1.06, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.chrome}>
        <cylinderGeometry args={[0.018, 0.018, 0.76, 12]} />
      </mesh>
      {/* Round Retro LED Headlamp */}
      <mesh position={[0.78, 0.94, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.chrome}>
        <cylinderGeometry args={[0.1, 0.08, 0.14, 20]} />
      </mesh>
      <mesh position={[0.85, 0.94, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.headlight}>
        <cylinderGeometry args={[0.085, 0.085, 0.02, 20]} />
      </mesh>
      {/* Taillight */}
      <mesh position={[-1.12, 0.71, 0]} material={mats.taillight}>
        <boxGeometry args={[0.06, 0.06, 0.12]} />
      </mesh>
    </group>
  );
}

function SportsBikeModel({ colorHex }: { colorHex: string }) {
  const mats = useAutomotiveMaterials(colorHex);
  return (
    <group>
      <MotoWheel position={[0.92, 0.33, 0]} radius={0.33} width={0.14} mats={mats} />
      <MotoWheel position={[-0.9, 0.33, 0]} radius={0.33} width={0.2} mats={mats} />

      {/* Exposed Frame + Belly Pan */}
      <mesh position={[0, 0.47, 0]} castShadow material={mats.matteTrim}>
        <boxGeometry args={[0.76, 0.34, 0.3]} />
      </mesh>
      <mesh position={[0.06, 0.33, 0]} rotation={[0, 0, -0.06]} castShadow material={mats.paint}>
        <boxGeometry args={[0.74, 0.16, 0.32]} />
      </mesh>

      {/* Aerodynamic Side Fairing & Nose Cowl */}
      <mesh position={[0.48, 0.74, 0]} rotation={[0, 0, -0.35]} castShadow material={mats.paint}>
        <boxGeometry args={[0.78, 0.34, 0.36]} />
      </mesh>
      {/* Aggressive Front Nose */}
      <mesh position={[0.92, 0.79, 0]} rotation={[0, 0, -0.58]} castShadow material={mats.paint}>
        <boxGeometry args={[0.38, 0.2, 0.32]} />
      </mesh>
      {/* Twin LED Headlight Slits */}
      {[-0.08, 0.08].map((zPos) => (
        <mesh
          key={zPos}
          position={[1.06, 0.76, zPos]}
          rotation={[0, zPos > 0 ? -0.25 : 0.25, -0.2]}
          material={mats.headlight}
        >
          <boxGeometry args={[0.04, 0.035, 0.1]} />
        </mesh>
      ))}
      {/* Tinted Bubble Windscreen */}
      <mesh position={[0.78, 1.0, 0]} rotation={[0, 0, -0.78]} material={mats.glass}>
        <boxGeometry args={[0.42, 0.04, 0.28]} />
      </mesh>

      {/* Sculpted Tank & High Race Tail */}
      <mesh
        position={[0.16, 0.9, 0]}
        scale={[1.4, 0.65, 0.85]}
        castShadow
        material={mats.paint}
      >
        <sphereGeometry args={[0.24, 24, 20]} />
      </mesh>
      <mesh position={[-0.36, 0.8, 0]} rotation={[0, 0, 0.15]} material={mats.leather}>
        <boxGeometry args={[0.52, 0.1, 0.24]} />
      </mesh>
      <mesh position={[-0.84, 0.92, 0]} rotation={[0, 0, 0.32]} castShadow material={mats.paint}>
        <boxGeometry args={[0.62, 0.14, 0.26]} />
      </mesh>
      <mesh position={[-1.12, 0.97, 0]} rotation={[0, 0, 0.25]} material={mats.taillight}>
        <boxGeometry args={[0.06, 0.04, 0.16]} />
      </mesh>

      {/* Gold USD Forks */}
      {[-0.09, 0.09].map((zPos) => (
        <mesh
          key={zPos}
          position={[0.74, 0.64, zPos]}
          rotation={[0, 0, 0.35]}
          material={mats.goldAnodized}
        >
          <cylinderGeometry args={[0.025, 0.023, 0.72, 12]} />
        </mesh>
      ))}
      {/* Stubby Titanium Exhaust */}
      <mesh
        position={[-0.58, 0.42, 0.2]}
        rotation={[0, 0, Math.PI / 2 - 0.35]}
        material={mats.chrome}
      >
        <cylinderGeometry args={[0.055, 0.042, 0.46, 16]} />
      </mesh>
    </group>
  );
}

function ScooterModel({ colorHex }: { colorHex: string }) {
  const mats = useAutomotiveMaterials(colorHex);
  return (
    <group>
      <MotoWheel position={[0.74, 0.26, 0]} radius={0.26} width={0.11} mats={mats} />
      <MotoWheel position={[-0.72, 0.25, 0]} radius={0.25} width={0.12} mats={mats} />

      {/* Flat Floorboard */}
      <mesh position={[0.04, 0.31, 0]} castShadow material={mats.matteTrim}>
        <boxGeometry args={[0.88, 0.08, 0.42]} />
      </mesh>
      {/* Curved Front Apron Shield */}
      <mesh position={[0.56, 0.68, 0]} rotation={[0, 0, 0.28]} castShadow material={mats.paint}>
        <boxGeometry args={[0.24, 0.68, 0.42]} />
      </mesh>
      {/* Front Apron LED DRL + Headlamp */}
      <mesh position={[0.68, 0.72, 0]} rotation={[0, 0, 0.28]} material={mats.headlight}>
        <boxGeometry args={[0.03, 0.14, 0.2]} />
      </mesh>
      {/* Handlebar Head Cowl */}
      <mesh position={[0.45, 1.07, 0]} castShadow material={mats.paint}>
        <boxGeometry args={[0.2, 0.14, 0.32]} />
      </mesh>
      <mesh position={[0.42, 1.09, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.matteTrim}>
        <cylinderGeometry args={[0.018, 0.018, 0.64, 12]} />
      </mesh>
      {/* Mirrors */}
      {[-0.28, 0.28].map((zPos) => (
        <mesh key={zPos} position={[0.42, 1.24, zPos]} material={mats.matteTrim}>
          <boxGeometry args={[0.05, 0.07, 0.11]} />
        </mesh>
      ))}
      {/* Rear Body Panels */}
      <mesh position={[-0.45, 0.56, 0]} castShadow material={mats.paint}>
        <boxGeometry args={[0.88, 0.34, 0.44]} />
      </mesh>
      {/* Wide Seat & Grab Rail */}
      <mesh position={[-0.36, 0.78, 0]} castShadow material={mats.leather}>
        <boxGeometry args={[0.68, 0.12, 0.34]} />
      </mesh>
      <mesh position={[-0.78, 0.81, 0]} material={mats.chrome}>
        <boxGeometry args={[0.16, 0.04, 0.28]} />
      </mesh>
      <mesh position={[-0.9, 0.66, 0]} material={mats.taillight}>
        <boxGeometry args={[0.04, 0.09, 0.22]} />
      </mesh>
      {/* Exhaust */}
      <mesh
        position={[-0.55, 0.27, 0.19]}
        rotation={[0, 0, Math.PI / 2]}
        material={mats.matteTrim}
      >
        <cylinderGeometry args={[0.05, 0.04, 0.52, 12]} />
      </mesh>
    </group>
  );
}

function HatchbackModel({ colorHex }: { colorHex: string }) {
  const mats = useAutomotiveMaterials(colorHex);
  return (
    <group>
      <CarWheel position={[1.18, 0.34, 0.82]} radius={0.34} width={0.23} mats={mats} />
      <CarWheel position={[1.18, 0.34, -0.82]} radius={0.34} width={0.23} mats={mats} />
      <CarWheel position={[-1.15, 0.34, 0.82]} radius={0.34} width={0.23} mats={mats} />
      <CarWheel position={[-1.15, 0.34, -0.82]} radius={0.34} width={0.23} mats={mats} />

      {/* Lower Body & Side Skirts */}
      <mesh position={[0, 0.48, 0]} castShadow receiveShadow material={mats.paint}>
        <boxGeometry args={[3.55, 0.56, 1.66]} />
      </mesh>
      <mesh position={[0, 0.22, 0]} material={mats.matteTrim}>
        <boxGeometry args={[3.45, 0.14, 1.62]} />
      </mesh>
      {/* Raked Hood */}
      <mesh position={[1.22, 0.72, 0]} rotation={[0, 0, -0.14]} castShadow material={mats.paint}>
        <boxGeometry args={[1.08, 0.16, 1.56]} />
      </mesh>
      {/* Cabin & Roofline */}
      <mesh position={[-0.28, 1.02, 0]} castShadow material={mats.paint}>
        <boxGeometry args={[1.95, 0.56, 1.42]} />
      </mesh>
      {/* Angled Windshield */}
      <mesh position={[0.72, 0.98, 0]} rotation={[0, 0, -0.78]} material={mats.glass}>
        <boxGeometry args={[0.68, 0.06, 1.34]} />
      </mesh>
      {/* Side & Rear Windows */}
      <mesh position={[-0.25, 1.03, 0]} material={mats.glass}>
        <boxGeometry args={[1.82, 0.42, 1.44]} />
      </mesh>
      {/* Hatchback Rear Spoiler */}
      <mesh position={[-1.34, 1.29, 0]} rotation={[0, 0, 0.18]} material={mats.matteTrim}>
        <boxGeometry args={[0.26, 0.05, 1.36]} />
      </mesh>
      {/* Front Grille & LED Headlights */}
      <mesh position={[1.79, 0.45, 0]} material={mats.matteTrim}>
        <boxGeometry args={[0.04, 0.24, 0.92]} />
      </mesh>
      {[-0.58, 0.58].map((zPos) => (
        <mesh key={zPos} position={[1.78, 0.61, zPos]} material={mats.headlight}>
          <boxGeometry args={[0.04, 0.1, 0.34]} />
        </mesh>
      ))}
      {/* Taillight Clusters */}
      {[-0.58, 0.58].map((zPos) => (
        <mesh key={zPos} position={[-1.78, 0.65, zPos]} material={mats.taillight}>
          <boxGeometry args={[0.04, 0.12, 0.36]} />
        </mesh>
      ))}
      {/* Wing Mirrors */}
      {[-0.86, 0.86].map((zPos) => (
        <mesh key={zPos} position={[0.58, 0.85, zPos]} material={mats.paint}>
          <boxGeometry args={[0.14, 0.09, 0.16]} />
        </mesh>
      ))}
    </group>
  );
}

function SedanModel({ colorHex }: { colorHex: string }) {
  const mats = useAutomotiveMaterials(colorHex);
  return (
    <group>
      <CarWheel position={[1.38, 0.34, 0.84]} radius={0.34} width={0.24} mats={mats} />
      <CarWheel position={[1.38, 0.34, -0.84]} radius={0.34} width={0.24} mats={mats} />
      <CarWheel position={[-1.35, 0.34, 0.84]} radius={0.34} width={0.24} mats={mats} />
      <CarWheel position={[-1.35, 0.34, -0.84]} radius={0.34} width={0.24} mats={mats} />

      {/* Extended Low-Slung Sedan Chassis */}
      <mesh position={[0, 0.47, 0]} castShadow receiveShadow material={mats.paint}>
        <boxGeometry args={[4.2, 0.52, 1.72]} />
      </mesh>
      <mesh position={[0, 0.22, 0]} material={mats.matteTrim}>
        <boxGeometry args={[4.1, 0.12, 1.68]} />
      </mesh>
      {/* Long Sculpted Hood */}
      <mesh position={[1.38, 0.72, 0]} rotation={[0, 0, -0.09]} castShadow material={mats.paint}>
        <boxGeometry args={[1.32, 0.14, 1.62]} />
      </mesh>
      {/* Sleek Fastback Cabin */}
      <mesh position={[-0.12, 0.98, 0]} castShadow material={mats.paint}>
        <boxGeometry args={[1.95, 0.5, 1.44]} />
      </mesh>
      <mesh position={[0.85, 0.94, 0]} rotation={[0, 0, -0.78]} material={mats.glass}>
        <boxGeometry args={[0.66, 0.06, 1.36]} />
      </mesh>
      <mesh position={[-1.08, 0.92, 0]} rotation={[0, 0, 0.62]} material={mats.glass}>
        <boxGeometry args={[0.72, 0.06, 1.36]} />
      </mesh>
      <mesh position={[-0.12, 0.98, 0]} material={mats.glass}>
        <boxGeometry args={[1.76, 0.38, 1.46]} />
      </mesh>
      {/* Boot Decklid + Subtle Lip Spoiler */}
      <mesh position={[-1.68, 0.76, 0]} material={mats.paint}>
        <boxGeometry args={[0.78, 0.12, 1.6]} />
      </mesh>
      <mesh position={[-2.04, 0.84, 0]} material={mats.matteTrim}>
        <boxGeometry args={[0.14, 0.04, 1.44]} />
      </mesh>
      {/* Chrome Diamond Front Grille & Headlights */}
      <mesh position={[2.11, 0.48, 0]} material={mats.chrome}>
        <boxGeometry args={[0.04, 0.22, 0.96]} />
      </mesh>
      {[-0.6, 0.6].map((zPos) => (
        <mesh key={zPos} position={[2.1, 0.6, zPos]} material={mats.headlight}>
          <boxGeometry args={[0.04, 0.08, 0.38]} />
        </mesh>
      ))}
      {/* Connected LED Light-bar Taillight */}
      <mesh position={[-2.11, 0.66, 0]} material={mats.taillight}>
        <boxGeometry args={[0.04, 0.08, 1.48]} />
      </mesh>
      {/* Twin Chrome Exhaust Tips */}
      {[-0.52, 0.52].map((zPos) => (
        <mesh
          key={zPos}
          position={[-2.1, 0.23, zPos]}
          rotation={[0, 0, Math.PI / 2]}
          material={mats.chrome}
        >
          <cylinderGeometry args={[0.045, 0.045, 0.14, 12]} />
        </mesh>
      ))}
      {/* Mirrors */}
      {[-0.9, 0.9].map((zPos) => (
        <mesh key={zPos} position={[0.62, 0.82, zPos]} material={mats.paint}>
          <boxGeometry args={[0.16, 0.08, 0.16]} />
        </mesh>
      ))}
    </group>
  );
}

function SuvModel({ colorHex }: { colorHex: string }) {
  const mats = useAutomotiveMaterials(colorHex);
  return (
    <group>
      <CarWheel position={[1.32, 0.41, 0.92]} radius={0.41} width={0.28} mats={mats} />
      <CarWheel position={[1.32, 0.41, -0.92]} radius={0.41} width={0.28} mats={mats} />
      <CarWheel position={[-1.32, 0.41, 0.92]} radius={0.41} width={0.28} mats={mats} />
      <CarWheel position={[-1.32, 0.41, -0.92]} radius={0.41} width={0.28} mats={mats} />

      {/* Muscular High-Clearance Body */}
      <mesh position={[0, 0.64, 0]} castShadow receiveShadow material={mats.paint}>
        <boxGeometry args={[4.15, 0.68, 1.88]} />
      </mesh>
      {/* Black Cladding & Skid Plates */}
      <mesh position={[0, 0.3, 0]} material={mats.matteTrim}>
        <boxGeometry args={[4.2, 0.18, 1.92]} />
      </mesh>
      <mesh position={[2.08, 0.28, 0]} material={mats.chrome}>
        <boxGeometry args={[0.06, 0.14, 1.05]} />
      </mesh>
      {/* Tall Boxy Greenhouse Cabin */}
      <mesh position={[-0.32, 1.24, 0]} castShadow material={mats.paint}>
        <boxGeometry args={[2.55, 0.62, 1.68]} />
      </mesh>
      <mesh position={[1.32, 0.98, 0]} castShadow material={mats.paint}>
        <boxGeometry args={[1.35, 0.14, 1.78]} />
      </mesh>
      {/* Windshield & Panoramic Glass */}
      <mesh position={[0.98, 1.2, 0]} rotation={[0, 0, -0.58]} material={mats.glass}>
        <boxGeometry args={[0.72, 0.06, 1.56]} />
      </mesh>
      <mesh position={[-0.32, 1.24, 0]} material={mats.glass}>
        <boxGeometry args={[2.35, 0.46, 1.7]} />
      </mesh>
      {/* Roof Rails */}
      {[-0.68, 0.68].map((zPos) => (
        <mesh key={zPos} position={[-0.36, 1.6, zPos]} material={mats.chrome}>
          <boxGeometry args={[2.15, 0.06, 0.06]} />
        </mesh>
      ))}
      {/* Bold Front Grille + Dual DRLs */}
      <mesh position={[2.09, 0.66, 0]} material={mats.matteTrim}>
        <boxGeometry args={[0.04, 0.34, 1.1]} />
      </mesh>
      {[-0.68, 0.68].map((zPos) => (
        <mesh key={zPos} position={[2.09, 0.78, zPos]} material={mats.headlight}>
          <boxGeometry args={[0.04, 0.12, 0.34]} />
        </mesh>
      ))}
      {[-0.72, 0.72].map((zPos) => (
        <mesh key={zPos} position={[-2.09, 0.78, zPos]} material={mats.taillight}>
          <boxGeometry args={[0.04, 0.24, 0.26]} />
        </mesh>
      ))}
      {/* Mirrors */}
      {[-1.02, 1.02].map((zPos) => (
        <mesh key={zPos} position={[0.76, 1.04, zPos]} material={mats.paint}>
          <boxGeometry args={[0.16, 0.12, 0.18]} />
        </mesh>
      ))}
    </group>
  );
}

export function VehicleModel3D({
  preset,
  colorHex,
}: {
  preset: Preset3dModel;
  colorHex: string;
}) {
  switch (preset) {
    case 'cruiser_bike':
      return <CruiserBikeModel colorHex={colorHex} />;
    case 'sports_bike':
      return <SportsBikeModel colorHex={colorHex} />;
    case 'scooter':
      return <ScooterModel colorHex={colorHex} />;
    case 'sedan':
      return <SedanModel colorHex={colorHex} />;
    case 'suv':
      return <SuvModel colorHex={colorHex} />;
    case 'hatchback':
    default:
      return <HatchbackModel colorHex={colorHex} />;
  }
}
