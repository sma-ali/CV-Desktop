'use client';

import { useEffect, useMemo } from 'react';
import { MeshBasicMaterial, PlaneGeometry } from 'three';
import type { SceneFonts } from '../core/fonts';
import { useCanvasTexture } from '../core/textures';
import { PHONE } from './layout';
import type { Part } from './merge';
import { box, cyl, MergedParts } from './shared';

// Le téléphone, posé à plat écran vers le haut : l'écran de verrouillage
// affiche « GrapheneOS ». Dessiné dans son repère, puis posé à sa place
// (PHONE, decor/layout.ts) ; le haut du téléphone regarde le mur.

const SCREEN_W = PHONE.w - 0.05;
const SCREEN_D = PHONE.d - 0.06;

function phoneParts(): Part[] {
  const shell = 0x1d1f24;
  return [
    {
      geometry: box(PHONE.w, PHONE.h, PHONE.d),
      color: shell,
      finish: 'satin',
      position: [0, PHONE.h / 2, 0],
    },
    // Les boutons sur la tranche droite.
    {
      geometry: box(0.02, 0.025, 0.16),
      color: 0x2c2f36,
      position: [PHONE.w / 2 + 0.008, PHONE.h / 2, -0.12],
    },
    {
      geometry: box(0.02, 0.025, 0.08),
      color: 0x2c2f36,
      position: [PHONE.w / 2 + 0.008, PHONE.h / 2, 0.06],
    },
    // La caméra frontale, en haut de l'écran.
    {
      geometry: cyl(0.014, 0.014, 0.004, 8),
      color: 0x050506,
      finish: 'gloss',
      position: [0, PHONE.h + 0.003, -SCREEN_D / 2 + 0.035],
    },
  ];
}

/** L'écran de verrouillage : l'heure, et GrapheneOS en dessous. */
function paintScreen(ctx: CanvasRenderingContext2D, w: number, h: number, fonts: SceneFonts) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0f1a2e');
  sky.addColorStop(1, '#05070c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8ecf4';
  ctx.font = `300 ${Math.round(w * 0.22)}px ${fonts.mono}`;
  ctx.fillText('14:32', w / 2, h * 0.2);
  ctx.font = `700 ${Math.round(w * 0.15)}px ${fonts.mono}`;
  ctx.fillStyle = '#7fb0ff';
  ctx.fillText('Graphene', w / 2, h * 0.5);
  ctx.fillText('OS', w / 2, h * 0.6);
  ctx.fillStyle = 'rgba(232, 236, 244, 0.5)';
  ctx.fillRect(w * 0.36, h * 0.95, w * 0.28, h * 0.008);
}

export function Phone() {
  const texture = useCanvasTexture({ width: 256, height: 512, draw: paintScreen });
  const screen = useMemo(() => new PlaneGeometry(SCREEN_W, SCREEN_D), []);
  const material = useMemo(
    () => new MeshBasicMaterial({ map: texture, toneMapped: false }),
    [texture],
  );
  useEffect(() => () => screen.dispose(), [screen]);
  useEffect(() => () => material.dispose(), [material]);

  return (
    <group name="decor-phone" position={PHONE.position} rotation={[0, PHONE.ry, 0]}>
      <MergedParts build={phoneParts} />
      <mesh
        geometry={screen}
        material={material}
        position={[0, PHONE.h + 0.001, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      />
    </group>
  );
}
