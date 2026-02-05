"use client";

import Image from "next/image";
import Link from "next/link";

interface LabListItemProps {
  name: string;
  field: string;
  code: string;
  imageUrl?: string;
  description: string;
}

export function LabListItem({
  name,
  field,
  code,
  imageUrl,
  description,
}: LabListItemProps) {
  return (
    <Link href={`/labs/${code}`} className="block">
      <div className="flex items-center gap-3 py-2 hover:bg-ig-elevated/50 transition-colors rounded-lg px-2 -mx-2">
        <div className="w-12 h-12 rounded-full border border-ig-stroke bg-ig-elevated shrink-0 overflow-hidden">
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt={name}
              className="w-full h-full object-cover"
              width={48}
              height={48}
              unoptimized
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-linear-to-tr from-blue-500 to-purple-600 text-sm font-bold text-white">
              {code || name.substring(0, 2).toUpperCase()}
            </div>
          )}
        </div>
        <div className="flex flex-col min-w-0 flex-1">
          <span className="text-sm font-semibold text-white truncate">
            {name}
          </span>
          <span className="text-xs text-ig-secondary truncate">{field}</span>
          <p className="text-[11px] text-white/50 truncate">{description}</p>
        </div>
      </div>
    </Link>
  );
}
