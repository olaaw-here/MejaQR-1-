import { OrderError } from "./orders";

// Pesan ramah untuk pelanggan. Detail teknis tidak pernah ditampilkan.
export function orderErrorMessage(e: unknown): string {
  if (!(e instanceof OrderError)) return "Pesanan belum bisa dikirim. Coba lagi sebentar lagi.";
  switch (e.code) {
    case "QR_INVALID": return "QR meja tidak valid. Scan ulang QR di meja Anda.";
    case "ITEM_UNAVAILABLE": return `${e.detail ?? "Salah satu menu"} sedang habis. Hapus dari pesanan lalu coba lagi.`;
    case "ITEM_NOT_FOUND":
    case "OPTION_INVALID": return "Ada menu yang sudah berubah. Kembali ke menu dan pilih ulang.";
    case "OPTION_REQUIRED": return "Ada pilihan wajib yang belum diisi. Kembali ke menu dan pilih ulang.";
    case "OPTION_TOO_MANY": return "Pilihan tambahan melebihi batas. Kembali ke menu dan pilih ulang.";
    case "RATE_LIMITED": return "Terlalu banyak pesanan dari meja ini. Tunggu sebentar lalu coba lagi.";
    case "ITEMS_INVALID":
    case "QTY_INVALID": return "Isi pesanan tidak valid. Periksa jumlah tiap menu.";
    default: return "Pesanan belum bisa dikirim. Coba lagi sebentar lagi.";
  }
}
