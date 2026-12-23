import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Stroke({ size = 20, strokeWidth = 2, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const LinkIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" />
    <path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" />
  </Stroke>
);

export const ArrowRightIcon = (p: IconProps) => (
  <Stroke strokeWidth={2.5} {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Stroke>
);

export const AlertIcon = (p: IconProps) => (
  <Stroke strokeWidth={2.2} {...p}>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 7v6M12 17h.01" />
  </Stroke>
);

export const CloseIcon = (p: IconProps) => (
  <Stroke strokeWidth={2.5} {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Stroke>
);

export const PlayIcon = ({ size = 12, ...rest }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 12 12" fill="currentColor" aria-hidden="true" {...rest}>
    <path d="M3 1.5v9l7.5-4.5z" />
  </svg>
);

export const PauseIcon = ({ size = 12, ...rest }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 12 12" fill="currentColor" aria-hidden="true" {...rest}>
    <path d="M2.5 1.5h2.5v9H2.5zM7 1.5h2.5v9H7z" />
  </svg>
);

export const SoundIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M11 5 6 9H2v6h4l5 4z" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
  </Stroke>
);

export const MutedIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M11 5 6 9H2v6h4l5 4z" />
    <path d="m22 9-6 6M16 9l6 6" />
  </Stroke>
);
