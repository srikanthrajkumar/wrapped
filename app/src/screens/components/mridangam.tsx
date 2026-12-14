// The Layavinyasam's mark (DESIGN.md "Shapes", 2026-12-10): a mridangam lying as it does on
// stage, its right head turned to us with the black soru on it. Tabler has no drum, so it is
// drawn to Tabler's rules (a 24 grid, a 2px stroke, round ends and joins, inside the 2px margin)
// and sits among Tabler's icons as one of them.
//
// Built from a perspective model of the drum, not by eye (the options page,
// https://claude.ai/artifact/5BBTrDvT2jc5bEkoBdrm3R, "How the drum is built"): the outline is
// the shell's silhouette, one cubic a side, its control points on the rims' tangents so it joins
// both ellipses smoothly; the soru is Tabler's dot at the head's projected centre, clear of its
// rim at 20px; the strap is the ring at the bulge. Symmetric about y = 12.

import type { SVGProps } from 'react';
import { cn } from '@/lib/utils';

export function IconMridangam({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      className={cn('size-6', className)}
      {...props}
    >
      <path d="M16.32 5.41C9.69 4.85 4.9 6.81 3.36 10.3A3.75 4 0 0 0 3.36 13.7C4.9 17.19 9.69 19.15 16.32 18.59" />
      <path d="M11 12a5 6.6 0 1 0 10 0a5 6.6 0 1 0 -10 0" />
      <path d="M15.6 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
      <path d="M7.4 6.56V17.44" />
    </svg>
  );
}
