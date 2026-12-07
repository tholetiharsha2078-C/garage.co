'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  ContactShadows,
  Environment,
  Lightformer,
  MeshReflectorMaterial,
  OrbitControls,
  Sparkles,
} from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { Preset3dModel } from '@/types/database';
import { CAMERA_PRESETS, type CameraPresetId } from './VehicleModels';
import { RealVehicleModel, type ModelSourceMode } from './RealVehicleModel';

function CameraRigController({
  cameraPreset,
  autoRotate,
}: {
  cameraPreset: CameraPresetId;
  autoRotate: boolean;
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const desiredPos = useRef(new THREE.Vector3(...CAMERA_PRESETS.hero.position));
  const desiredTarget = useRef(new THREE.Vector3(...CAMERA_PRESETS.hero.target));
  const transitioningRef = useRef(false);

  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraPreset];
    desiredPos.current.set(...preset.position);
    desiredTarget.current.set(...preset.target);
    transitioningRef.current = true;
  }, [cameraPreset]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (transitioningRef.current) {
      const alpha = 1 - Math.exp(-5.0 * Math.min(delta, 0.05));
      camera.position.lerp(desiredPos.current, alpha);
      controls.target.lerp(desiredTarget.current, alpha);

      if (
        camera.position.distanceTo(desiredPos.current) < 0.035 &&
        controls.target.distanceTo(desiredTarget.current) < 0.025
      ) {
        transitioningRef.current = false;
      }
    }

    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.06}
      autoRotate={autoRotate}
      autoRotateSpeed={0.55}
      minDistance={2.3}
      maxDistance={8.5}
      minPolarAngle={0.2}
      maxPolarAngle={Math.PI / 2 - 0.05}
      onStart={() => {
        transitioningRef.current = false;
      }}
    />
  );
}

function MotorsportBayArchitecture({ accentColor }: { accentColor: string }) {
  const pillarPositions: [number, number, number][] = [
    [-5.8, 2.5, -5.2],
    [-2.4, 2.5, -6.5],
    [2.4, 2.5, -6.5],
    [5.8, 2.5, -5.2],
  ];

  return (
    <group>
      {/* Background architectural garage pillars with subtle LED strip */}
      {pillarPositions.map(([x, y, z], idx) => (
        <group key={idx} position={[x, y, z]}>
          <mesh>
            <boxGeometry args={[0.38, 5.2, 0.42]} />
            <meshStandardMaterial color="#0b0d14" roughness={0.6} metalness={0.5} />
          </mesh>
          <mesh position={[0, 0, 0.22]}>
            <boxGeometry args={[0.04, 3.8, 0.02]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? '#ff1e56' : '#00e5ff'}
              emissive={idx % 2 === 0 ? '#ff1e56' : '#00e5ff'}
              emissiveIntensity={1.4}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* Recessed Asphalt Illuminated Turntable Platform */}
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.56, 2.66, 96]} />
        <meshStandardMaterial
          color="#0d111a"
          metalness={0.85}
          roughness={0.3}
        />
      </mesh>
      <mesh position={[0, 0.007, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.66, 2.71, 96]} />
        <meshStandardMaterial
          color={accentColor}
          emissive={accentColor}
          emissiveIntensity={2.2}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0.007, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.82, 2.84, 96]} />
        <meshStandardMaterial
          color="#00e5ff"
          emissive="#00e5ff"
          emissiveIntensity={1.6}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

export default function ShowroomCanvas({
  preset,
  colorHex,
  cameraPreset,
  autoRotate,
  onModelSourceChange,
}: {
  preset: Preset3dModel;
  colorHex: string;
  cameraPreset: CameraPresetId;
  autoRotate: boolean;
  onModelSourceChange?: (source: ModelSourceMode) => void;
}) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: CAMERA_PRESETS.hero.position, fov: 38, near: 0.1, far: 90 }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.15,
        powerPreference: 'high-performance',
      }}
    >
      <color attach="background" args={['#04060b']} />
      <fog attach="fog" args={['#04060b', 7.5, 22]} />

      <ambientLight intensity={0.28} />

      {/* Overhead key spotlight casting soft floor shadows */}
      <spotLight
        position={[0.5, 7.8, 1.8]}
        angle={0.52}
        penumbra={0.82}
        intensity={3.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0001}
        color="#f8fafc"
      />
      {/* Left Crimson & Right Electric Cyan Racing Rim Lights */}
      <pointLight position={[-4.8, 2.1, -2.8]} intensity={2.2} color="#ff1e56" />
      <pointLight position={[4.8, 2.0, 2.8]} intensity={2.0} color="#00e5ff" />

      {/* Asphalt 9 Motorsport Studio Softbox & Neon Strip Reflections */}
      <Environment resolution={512} frames={1}>
        <group>
          {/* Twin Angled Overhead Linear LED Light Strips */}
          <Lightformer
            form="rect"
            intensity={4.2}
            position={[0, 6.2, -1.6]}
            rotation={[Math.PI / 2 - 0.18, 0, 0]}
            scale={[11, 0.75, 1]}
            color="#ffffff"
          />
          <Lightformer
            form="rect"
            intensity={4.0}
            position={[0, 6.2, 1.6]}
            rotation={[Math.PI / 2 + 0.18, 0, 0]}
            scale={[11, 0.75, 1]}
            color="#f8fafc"
          />
          {/* Flank Specular Strips for Sleek Side Reflections */}
          <Lightformer
            form="rect"
            intensity={3.4}
            position={[-6.5, 2.4, 0]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[10, 0.55, 1]}
            color="#ffffff"
          />
          <Lightformer
            form="rect"
            intensity={3.4}
            position={[6.5, 2.4, 0]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[10, 0.55, 1]}
            color="#ffffff"
          />
          {/* Left Wall Neon Crimson / Magenta Rim Strip */}
          <Lightformer
            form="rect"
            intensity={3.2}
            position={[-5.2, 1.35, -3.5]}
            rotation={[0, Math.PI / 3, 0]}
            scale={[7, 0.4, 1]}
            color="#ff1e56"
          />
          {/* Right Wall Electric Cyan Rim Strip */}
          <Lightformer
            form="rect"
            intensity={3.0}
            position={[5.2, 1.35, 3.5]}
            rotation={[0, -Math.PI * 0.65, 0]}
            scale={[7, 0.4, 1]}
            color="#00e5ff"
          />
          {/* Overhead Halo Ring */}
          <Lightformer
            form="ring"
            intensity={2.2}
            position={[0, 7.5, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[5.5, 5.5, 1]}
            color="#e2e8f0"
          />
        </group>
      </Environment>

      <MotorsportBayArchitecture accentColor={colorHex} />

      {/* Wet Epoxy Polished Concrete Floor */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[20, 72]} />
        <MeshReflectorMaterial
          blur={[300, 100]}
          resolution={1024}
          mixBlur={0.8}
          mixStrength={45}
          roughness={0.22}
          depthScale={1.08}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.4}
          color="#090c14"
          metalness={0.6}
        />
      </mesh>

      <ContactShadows
        position={[0, 0.011, 0]}
        opacity={0.78}
        scale={11}
        blur={1.9}
        far={4}
      />

      <Sparkles
        count={48}
        scale={[9, 3.6, 9]}
        size={1.3}
        speed={0.2}
        opacity={0.26}
        color="#f8fafc"
      />

      <RealVehicleModel
        preset={preset}
        colorHex={colorHex}
        onModelSourceChange={onModelSourceChange}
      />

      <CameraRigController cameraPreset={cameraPreset} autoRotate={autoRotate} />

      <EffectComposer multisampling={4}>
        <Bloom
          mipmapBlur
          luminanceThreshold={1.0}
          intensity={0.75}
          radius={0.65}
        />
        <Vignette eskil={false} offset={0.22} darkness={0.68} />
      </EffectComposer>
    </Canvas>
  );
}
