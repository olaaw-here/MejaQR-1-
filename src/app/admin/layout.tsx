import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Barista · MejaQR",
  robots: { index: false, follow: false }, // halaman staf tidak boleh muncul di mesin pencari
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
