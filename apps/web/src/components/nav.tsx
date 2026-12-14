import Link from "next/link";

const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/shoes", label: "Shoes" },
  { href: "/runs", label: "Runs" },
  { href: "/import", label: "Import" },
];

export function Nav() {
  return (
    <header className="border-b">
      <nav className="mx-auto flex w-full max-w-4xl items-center gap-5 px-6 py-3 text-sm">
        <span className="font-semibold">GO Running</span>
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="text-zinc-600 hover:text-black dark:text-zinc-400 dark:hover:text-white">
            {l.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
