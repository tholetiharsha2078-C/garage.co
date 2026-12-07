'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import type { Preset3dModel } from '@/types/database';
import { VehicleModel3D } from './VehicleModels';

export type ModelSourceMode = 'glb' | 'procedural';

const resolvedUrlCache = new Map<Preset3dModel, string | null>();
const inFlightResolution = new Map<Preset3dModel, Promise<string | null>>();

const BODY_PAINT_MAT_REGEX =
  /paint|body|carpaint|car_paint|exterior|fairing|tank|shell|coat|coloured|primary|^base$/i;

const EXCLUDED_MAT_REGEX =
  /glass|glas|window|windshield|windscreen|tire|tyre|rubber|wheel|rim|alloy|chrom|brake|caliper|calliper|disc|rotor|light|headlight|taillight|fog|lamp|led|drl|glow|interior|int_|int_color|leather|seat|dashboard|dash_|carpet|alcantara|steering|exhaust|muffler|grille|grid|plastic|trim|plate|badge|logo|mirror|carbon|fork|chain|engine|suspension|cabin|speedo|gear_p|pzero|michelin/i;

const LIGHT_EMISSIVE_REGEX =
  /headlight|taillight|brake_light|tail_light|head_light|fogred|intsignal|light_red|^light$|^light_|\bled\b|\bdrl\b|lamp|glow|beam|signal/i;

async function checkBinaryGlb(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Range: 'bytes=0-3' },
      cache: 'no-cache',
    });
    if (!res.ok) return false;
    const ct = (res.headers.get('content-type') ?? '').toLowerCase();
    if (ct.includes('text/html')) return false;
    const buf = new Uint8Array(await res.arrayBuffer());
    // Binary glTF starts with ASCII "glTF" (0x67, 0x6c, 0x54, 0x46)
    return (
      buf.length >= 4 &&
      buf[0] === 0x67 &&
      buf[1] === 0x6c &&
      buf[2] === 0x54 &&
      buf[3] === 0x46
    );
  } catch {
    return false;
  }
}

async function checkGltfJson(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: 'HEAD', cache: 'no-cache' });
    if (!res.ok) return false;
    const ct = (res.headers.get('content-type') ?? '').toLowerCase();
    return !ct.includes('text/html');
  } catch {
    return false;
  }
}

function resolveModelUrl(preset: Preset3dModel): Promise<string | null> {
  if (resolvedUrlCache.has(preset)) {
    return Promise.resolve(resolvedUrlCache.get(preset) ?? null);
  }
  const existing = inFlightResolution.get(preset);
  if (existing) return existing;

  const promise = (async () => {
    // 1. Packed binary .glb file (/models/sedan.glb)
    const glbFileUrl = `/models/${preset}.glb`;
    if (await checkBinaryGlb(glbFileUrl)) {
      resolvedUrlCache.set(preset, glbFileUrl);
      return glbFileUrl;
    }

    // 2. Unpacked glTF inside renamed folder (/models/sedan.glb/scene.gltf)
    const nestedGlbFolderUrl = `/models/${preset}.glb/scene.gltf`;
    if (await checkGltfJson(nestedGlbFolderUrl)) {
      resolvedUrlCache.set(preset, nestedGlbFolderUrl);
      return nestedGlbFolderUrl;
    }

    // 3. Unpacked glTF folder (/models/sedan/scene.gltf)
    const folderUrl = `/models/${preset}/scene.gltf`;
    if (await checkGltfJson(folderUrl)) {
      resolvedUrlCache.set(preset, folderUrl);
      return folderUrl;
    }

    resolvedUrlCache.set(preset, null);
    return null;
  })().finally(() => {
    inFlightResolution.delete(preset);
  });

  inFlightResolution.set(preset, promise);
  return promise;
}

function createRepaintedMaterial(
  origMat: THREE.Material,
  colorHex: string,
  preserveTextureMap: boolean
): THREE.MeshPhysicalMaterial {
  const isMatte = colorHex.toLowerCase() === '#18181b';
  const stdLike = origMat as Partial<THREE.MeshStandardMaterial>;

  return new THREE.MeshPhysicalMaterial({
    name: origMat.name,
    map: preserveTextureMap ? (stdLike.map ?? null) : null,
    normalMap: stdLike.normalMap ?? null,
    roughnessMap: stdLike.roughnessMap ?? null,
    aoMap: stdLike.aoMap ?? null,
    color: new THREE.Color(colorHex),
    metalness: isMatte ? 0.35 : 0.85,
    roughness: isMatte ? 0.52 : 0.15,
    clearcoat: isMatte ? 0.14 : 1.0,
    clearcoatRoughness: isMatte ? 0.42 : 0.06,
    envMapIntensity: isMatte ? 0.95 : 1.6,
  });
}

function boostEmissiveMaterial(
  origMat: THREE.Material,
  combinedName: string
): THREE.Material {
  const cloned = origMat.clone();
  if (
    cloned instanceof THREE.MeshStandardMaterial ||
    cloned instanceof THREE.MeshPhysicalMaterial
  ) {
    if (cloned.emissive.getHex() === 0) {
      const isRear = /tail|brake|rear|stop|red|fogred/i.test(combinedName);
      cloned.emissive = new THREE.Color(isRear ? '#ff1e56' : '#e0f2fe');
    }
    cloned.emissiveIntensity = Math.max(cloned.emissiveIntensity || 0, 2.5);
    cloned.toneMapped = false;
  }
  return cloned;
}

function getColorSaturationSpread(mat: THREE.Material): number {
  const std = mat as Partial<THREE.MeshStandardMaterial>;
  if (!std.color) return 0;
  const max = Math.max(std.color.r, std.color.g, std.color.b);
  const min = Math.min(std.color.r, std.color.g, std.color.b);
  return max - min;
}

class GLTFErrorBoundary extends React.Component<
  {
    fallback: React.ReactNode;
    onError?: () => void;
    resetKey: string;
    children: React.ReactNode;
  },
  { hasError: boolean; lastKey: string }
> {
  constructor(props: {
    fallback: React.ReactNode;
    onError?: () => void;
    resetKey: string;
    children: React.ReactNode;
  }) {
    super(props);
    this.state = { hasError: false, lastKey: props.resetKey };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  static getDerivedStateFromProps(
    nextProps: { resetKey: string },
    prevState: { hasError: boolean; lastKey: string }
  ) {
    if (nextProps.resetKey !== prevState.lastKey) {
      return { hasError: false, lastKey: nextProps.resetKey };
    }
    return null;
  }

  override componentDidCatch() {
    this.props.onError?.();
  }

  override render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function LoadedGLTFVehicle({
  url,
  preset,
  colorHex,
  onReady,
}: {
  url: string;
  preset: Preset3dModel;
  colorHex: string;
  onReady?: () => void;
}) {
  const gltf = useGLTF(url);

  const normalized = useMemo(() => {
    const clonedScene = gltf.scene.clone(true);
    clonedScene.updateMatrixWorld(true);

    const meshEntries: { mesh: THREE.Mesh; mats: THREE.Material[] }[] = [];
    const uniqueMaterialRefs = new Set<THREE.Material>();
    let hasPositivePaintMatch = false;
    let hasSaturatedCandidate = false;

    clonedScene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = true;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const meshName = (obj.name || '').toLowerCase();

      for (const m of mats) {
        if (!m) continue;
        uniqueMaterialRefs.add(m);
        const matName = (m.name || '').toLowerCase();
        if (
          BODY_PAINT_MAT_REGEX.test(matName) &&
          !EXCLUDED_MAT_REGEX.test(matName) &&
          !EXCLUDED_MAT_REGEX.test(meshName)
        ) {
          hasPositivePaintMatch = true;
        }
        if (
          !EXCLUDED_MAT_REGEX.test(matName) &&
          getColorSaturationSpread(m) > 0.15
        ) {
          hasSaturatedCandidate = true;
        }
      }
      meshEntries.push({ mesh: obj, mats });
    });

    // Single-material UV-baked models (e.g. cruiser_bike atlas) preserve their
    // multi-part PBR texture rather than overwriting tires/chrome/leather.
    const isSingleBakedAtlas = uniqueMaterialRefs.size <= 1;
    const createdMaterials: THREE.Material[] = [];

    for (const { mesh, mats } of meshEntries) {
      const meshName = (mesh.name || '').toLowerCase();
      const updated = mats.map((origMat) => {
        if (!origMat) return origMat;
        const matName = (origMat.name || '').toLowerCase();
        const combined = `${matName} ${meshName}`;

        if (isSingleBakedAtlas) {
          const cloned = origMat.clone();
          if (cloned instanceof THREE.MeshStandardMaterial) {
            const enhanced = new THREE.MeshPhysicalMaterial({
              name: cloned.name,
              map: cloned.map,
              normalMap: cloned.normalMap,
              roughnessMap: cloned.roughnessMap,
              metalnessMap: cloned.metalnessMap,
              aoMap: cloned.aoMap,
              color: cloned.color,
              metalness: Math.max(cloned.metalness ?? 0.3, 0.35),
              roughness: Math.min(cloned.roughness ?? 0.5, 0.48),
              clearcoat: 0.45,
              clearcoatRoughness: 0.14,
              envMapIntensity: 1.35,
            });
            cloned.dispose();
            createdMaterials.push(enhanced);
            return enhanced;
          }
          createdMaterials.push(cloned);
          return cloned;
        }

        if (
          LIGHT_EMISSIVE_REGEX.test(matName) &&
          !/glass|glas/i.test(matName)
        ) {
          const lightMat = boostEmissiveMaterial(origMat, combined);
          createdMaterials.push(lightMat);
          return lightMat;
        }

        const isExcludedMat = EXCLUDED_MAT_REGEX.test(matName);
        const isExcludedMesh = EXCLUDED_MAT_REGEX.test(meshName);
        const isExplicitPaint =
          BODY_PAINT_MAT_REGEX.test(matName) &&
          !isExcludedMat &&
          !isExcludedMesh;

        let shouldRepaint = isExplicitPaint;

        if (!hasPositivePaintMatch && !isExcludedMat && !isExcludedMesh) {
          if (hasSaturatedCandidate) {
            shouldRepaint = getColorSaturationSpread(origMat) > 0.15;
          } else {
            const std = origMat as Partial<THREE.MeshStandardMaterial>;
            const isTransparent =
              Boolean(std.transparent) && (std.opacity ?? 1) < 0.95;
            const color = std.color;
            const isVeryDarkTrim =
              color !== undefined &&
              color.r < 0.08 &&
              color.g < 0.08 &&
              color.b < 0.08;
            if (!isTransparent && !isVeryDarkTrim) {
              shouldRepaint = true;
            }
          }
        }

        if (shouldRepaint) {
          // Only preserve texture map on subtle detail maps unless color is solid/light
          const preserveMap = /primary|coloured/i.test(matName);
          const painted = createRepaintedMaterial(origMat, colorHex, preserveMap);
          createdMaterials.push(painted);
          return painted;
        }

        const cloned = origMat.clone();
        createdMaterials.push(cloned);
        return cloned;
      });

      mesh.material = Array.isArray(mesh.material) ? updated : updated[0];
    }

    // Measure world bounding box of normalized scene
    const box = new THREE.Box3().setFromObject(clonedScene);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    // Align Z-forward models cleanly to studio X-axis so Hero/Side/Front match
    const rotateY = size.z > size.x * 1.15 ? Math.PI / 2 : 0;
    const isTwoWheeler =
      preset === 'cruiser_bike' ||
      preset === 'sports_bike' ||
      preset === 'scooter';
    const targetHorizontal = isTwoWheeler ? 2.6 : 4.0;
    const maxHoriz = Math.max(size.x, size.z, 0.001);
    const scale = targetHorizontal / maxHoriz;

    return {
      scene: clonedScene,
      scale,
      offset: [
        -center.x * scale,
        -box.min.y * scale,
        -center.z * scale,
      ] as [number, number, number],
      rotateY,
      createdMaterials,
    };
  }, [gltf.scene, preset, colorHex]);

  useEffect(() => {
    onReady?.();
    return () => {
      for (const mat of normalized.createdMaterials) {
        mat.dispose();
      }
    };
  }, [normalized, onReady]);

  return (
    <group rotation={[0, normalized.rotateY, 0]}>
      <group position={normalized.offset} scale={normalized.scale}>
        <primitive object={normalized.scene} />
      </group>
    </group>
  );
}

export function RealVehicleModel({
  preset,
  colorHex,
  onModelSourceChange,
}: {
  preset: Preset3dModel;
  colorHex: string;
  onModelSourceChange?: (source: ModelSourceMode) => void;
}) {
  const [resolvedUrlMap, setResolvedUrlMap] = useState<
    Partial<Record<Preset3dModel, string | null>>
  >(() =>
    resolvedUrlCache.has(preset)
      ? { [preset]: resolvedUrlCache.get(preset) ?? null }
      : {}
  );

  useEffect(() => {
    let active = true;
    resolveModelUrl(preset).then((url) => {
      if (!active) return;
      setResolvedUrlMap((prev) => ({ ...prev, [preset]: url }));
      if (!url) {
        onModelSourceChange?.('procedural');
      }
    });
    return () => {
      active = false;
    };
  }, [preset, onModelSourceChange]);

  const activeUrl = resolvedUrlMap[preset];
  const proceduralFallback = (
    <VehicleModel3D preset={preset} colorHex={colorHex} />
  );

  if (!activeUrl) {
    return proceduralFallback;
  }

  return (
    <GLTFErrorBoundary
      resetKey={activeUrl}
      fallback={proceduralFallback}
      onError={() => {
        resolvedUrlCache.set(preset, null);
        onModelSourceChange?.('procedural');
      }}
    >
      <Suspense fallback={proceduralFallback}>
        <LoadedGLTFVehicle
          url={activeUrl}
          preset={preset}
          colorHex={colorHex}
          onReady={() => onModelSourceChange?.('glb')}
        />
      </Suspense>
    </GLTFErrorBoundary>
  );
}
