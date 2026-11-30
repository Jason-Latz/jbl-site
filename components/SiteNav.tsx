"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const primary = [["/writings", "Writings"], ["/travel", "Travel"]] as const;
const secondary = [["/photography", "Photography"], ["/books", "Books"], ["/experience", "Experience"]] as const;

export default function SiteNav() {
  const pathname = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [pathname]);

  function link([href, label]: readonly [string, string]) {
    return (
      <Link href={href} key={href} prefetch={false}
        aria-current={pathname === href || pathname.startsWith(href + "/") ? "page" : undefined}
        onClick={() => { if (menu.current) menu.current.open = false; }}>
        {label}
      </Link>
    );
  }

  return (
    <nav className="nav" aria-label="Main navigation">
      {primary.map(link)}
      <div className="nav-secondary">{secondary.map(link)}</div>
      <details className="nav-more" ref={menu}
        onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }}
        onKeyDown={event => {
          if (event.key !== "Escape" || !menu.current?.open) return;
          menu.current.open = false;
          menu.current.querySelector("summary")?.focus();
          event.stopPropagation();
        }}>
        <summary>More <span aria-hidden="true">⌄</span></summary>
        <div>{secondary.map(link)}</div>
      </details>
    </nav>
  );
}
