"use client";

import { User } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

export function Header() {
  return (
    <header className="sticky top-0 z-40 bg-black/80 backdrop-blur-md px-4 py-3 flex items-center justify-between border-b border-white/5">
      <div className="flex items-center gap-2">
        {/* Logo Image and Text */}
        <Image
          src={`${basePath}/logo.png`}
          alt="re.search Logo"
          width={32}
          height={32}
          className="w-8 h-8 object-contain"
          unoptimized
        />
        <h1 className="font-bold text-xl tracking-tight text-white flex items-center gap-1">
          re.search
        </h1>
      </div>

      <div className="flex items-center gap-5">
        <Link
          href="/profile"
          className="relative active:scale-90 transition-transform"
        >
          <User className="w-6 h-6 text-white" strokeWidth={2} />
        </Link>
      </div>
    </header>
  );
}
