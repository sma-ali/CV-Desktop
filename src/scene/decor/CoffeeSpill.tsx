'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { MeshStandardMaterial, PlaneGeometry, type Group } from 'three';
import { DESK, DESK_PORTRAIT_Z1 } from '../core/constants';
import { usePortrait } from '../core/portrait';
import { useSceneStoreApi } from '../core/store-context';
import { useCanvasTexture } from '../core/textures';
import { paintPuddle } from './paint';
import { puddleScale, SPILL, updateSpill, type SpillState } from './spill';

// La flaque de café, posée sur le plateau là où la tasse s'est renversée
// (spill.ts). Elle ne suit pas la tasse : elle reste où le café est tombé,
// jusqu'à ce que la tasse revienne debout à sa place (« Ranger le bureau »).

export function CoffeeSpill({ spill }: { spill: SpillState }) {
  const store = useSceneStoreApi();
  const portrait = usePortrait();
  const group = useRef<Group>(null);
  const texture = useCanvasTexture({
    width: 256,
    height: 256,
    draw: paintPuddle,
    usesFonts: false,
  });
  const geometry = useMemo(() => new PlaneGeometry(SPILL.radius * 2, SPILL.radius * 2), []);
  const material = useMemo(
    () =>
      new MeshStandardMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        roughness: 0.15,
        metalness: 0,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    [texture],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame(() => {
    const { desk, frame, settings, sound } = store.getState();
    const was = spill.spilled;
    const area = {
      x0: DESK.x0,
      x1: DESK.x1,
      z0: DESK.z0,
      z1: portrait ? DESK_PORTRAIT_Z1 : DESK.z1,
    };
    updateSpill(spill, desk.mug, frame.t, area);
    if (!was && spill.spilled) sound.play('splash', 1);
    const node = group.current;
    if (!node) return;
    const scale = puddleScale(spill, frame.t, settings.reducedMotion);
    node.visible = scale > 0.001;
    node.position.set(spill.x, 0.004, spill.z);
    node.rotation.y = spill.turn;
    node.scale.setScalar(Math.max(scale, 0.001));
  });

  return (
    <group ref={group} name="decor-spill" visible={false}>
      <mesh geometry={geometry} material={material} rotation={[-Math.PI / 2, 0, 0]} receiveShadow />
    </group>
  );
}
