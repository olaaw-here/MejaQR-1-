import Link from "next/link";

// Halaman utama platform. Pelanggan tidak mengaksesnya: mereka masuk lewat QR di meja (/{slug}?t=token).
export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col justify-center px-5">
      <h1 className="font-serif text-3xl font-semibold">MejaQR</h1>
      <p className="mt-2 text-[15px] text-muted">Buku menu digital untuk cafe dan restoran. Scan QR di meja untuk melihat menu dan memesan.</p>
      <Link href="/kopi-senja" className="mt-6 inline-flex w-fit items-center rounded-xl bg-accent px-4 py-2.5 text-sm font-medium text-card">
        Lihat demo: Kopi Senja
      </Link>
    </main>
  );
}
