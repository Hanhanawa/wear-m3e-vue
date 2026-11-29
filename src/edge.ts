/*
 * Copyright 2024 The Android Open Source Project
 * SPDX-License-Identifier: Apache-2.0
 * Adapted from Wear Compose Material 3 1.7.2 EdgeButton.kt, ShapeHelper and
 * EdgeButtonShape. All lengths below are logical dp.
 */
import { clamp, wearEasing } from "./geometry.ts";

export const edgeSizes = { "extra-small": 46, small: 56, medium: 70, large: 96 } as const;
export type EdgeSize = keyof typeof edgeSizes;

export function edgeGeometry(width: number, height: number) {
  if (height <= 0) return { path: "", contentLeft: width / 2, contentWidth: 0, containerAlpha: 0, contentAlpha: 0 };
  const fade = Math.max(0, 1 - height / 46);
  const ellipseHeight = (58 + (height - 46) * 1.42) * (1 - fade) + height * fade;
  const half = width / 2;
  const localHalf = Math.sqrt(Math.max(0, half ** 2 - (half - 3 - ellipseHeight / 2) ** 2));
  const contentLeft = Math.min(half, half - localHalf + 20 + height - ellipseHeight / 2);
  const ry = ellipseHeight / 2;
  const rx = Math.min(Math.sqrt(ry * (half - 3)), half - 3);
  const cut = fade * Math.PI / 2;
  const tx = half + rx * Math.cos(cut);
  const ty = height - ry + ry * Math.sin(cut);
  const tangentLength = Math.hypot(rx * Math.sin(cut), ry * Math.cos(cut));
  const tangentX = rx * Math.sin(cut) / tangentLength;
  const tangentY = -ry * Math.cos(cut) / tangentLength;
  const radius = ty / (1 + tangentX);
  const cx = tx + tangentY * radius;
  const cy = ty - tangentX * radius;
  const path = `M${cx} ${cy - radius} A${radius} ${radius} 0 0 1 ${tx} ${ty} A${rx} ${ry} 0 0 1 ${width - tx} ${ty} A${radius} ${radius} 0 0 1 ${width - cx} ${cy - radius} Z`;
  return {
    path, contentLeft, contentWidth: Math.max(0, width - 2 * contentLeft),
    containerAlpha: wearEasing(clamp((height - 4) / 26, 0, 1), 0.25, 0.75),
    contentAlpha: wearEasing(clamp((height - 30) / 8, 0, 1), 0.25, 0.75),
  };
}
