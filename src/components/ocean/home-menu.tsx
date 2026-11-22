"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";

const links = [
  { href: "/home?shore=north", label: "Home" },
  { href: "/forecast", label: "Forecast" },
  { href: "/channels", label: "Channels" },
  { href: "/harbors", label: "Harbors" },
  { href: "/status", label: "Data health" },
];

export function HomeMenu() {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="home-menu"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((value) => !value)}
        className="grid size-10 place-items-center rounded-full text-[#1d3557]"
      >
        {open ? <X className="size-5" strokeWidth={2.2} /> : <Menu className="size-5" strokeWidth={2.2} />}
      </button>
      {open ? (
        <nav
          id="home-menu"
          className="absolute right-0 top-11 z-20 w-48 rounded-2xl border border-[#e3e3e3] bg-white p-2 shadow-[0_12px_32px_rgba(20,30,40,0.12)]"
        >
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="block rounded-xl px-3 py-2.5 text-sm font-medium text-[#2e2e2e] hover:bg-[#f2f2f2]"
              onClick={() => setOpen(false)}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </div>
  );
}
