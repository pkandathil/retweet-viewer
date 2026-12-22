import Image from "next/image";
import { initialsOf } from "@/lib/format";
import type { Profile } from "@/lib/types";

export interface AvatarProps {
  profile: Pick<Profile, "name" | "handle" | "avatarUrl" | "avatarColor">;
  size?: "md" | "lg";
}

const SIZES = {
  md: { px: 56, className: "size-13 text-lg sm:size-14 sm:text-xl" },
  lg: { px: 80, className: "size-16 text-[22px] sm:size-20 sm:text-[26px]" },
};

/** Profile picture, or initials on a colour when there is none. Decorative: the name sits beside it. */
export function Avatar({ profile, size = "md" }: AvatarProps) {
  const s = SIZES[size];
  return (
    <div
      aria-hidden="true"
      className={`relative flex flex-none items-center justify-center overflow-hidden rounded-full font-bold text-ink ${s.className}`}
      style={{ backgroundColor: profile.avatarColor }}
    >
      {profile.avatarUrl ? (
        <Image src={profile.avatarUrl} alt="" fill sizes={`${s.px}px`} className="object-cover" />
      ) : (
        initialsOf(profile.name, profile.handle)
      )}
    </div>
  );
}
