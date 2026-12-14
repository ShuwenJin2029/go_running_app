import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-16">
      <h1 className="text-3xl font-semibold">PJ&apos;s Running App</h1>
      <p className="text-zinc-600 dark:text-zinc-400">Shoe rotation, mileage and marathon training in one place.</p>
      <nav className="flex gap-4">
        <Link className="rounded bg-black px-4 py-2 text-white dark:bg-white dark:text-black" href="/import">
          Import data
        </Link>
      </nav>
    </main>
  );
}
