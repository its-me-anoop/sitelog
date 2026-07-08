import Link from 'next/link';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-bg-subtle">
      <header className="border-b border-border px-6 py-4">
        <Link href="/" className="font-display text-lg font-semibold text-text-primary">
          SiteLog
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center px-6 py-16">{children}</main>
    </div>
  );
}
