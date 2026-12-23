// Ikon garis tipis (1.5px), sesuai arah desain. Tanpa font ikon eksternal agar halaman ringan.
type P = { className?: string };
const base = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export const SearchIcon = ({ className }: P) => (<svg {...base} className={className}><circle cx="11" cy="11" r="7.5" /><path d="m20.5 20.5-4.2-4.2" /></svg>);
export const PlusIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M12 5v14M5 12h14" /></svg>);
export const ArrowRightIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M5 12h14m-6-6 6 6-6 6" /></svg>);
export const CupIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M10 2v2M14 2v2M6 2v2M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1" /></svg>);
export const UtensilsIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M3 2v7a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6a2 2 0 0 0 2 2h3Zm0 0v7" /></svg>);
export const CookieIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5M8.5 8.5v.01M16 15.5v.01M12 12v.01M11 17v.01M7 14v.01" /></svg>);
export const CloseIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M18 6 6 18M6 6l12 12" /></svg>);
export const MinusIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M5 12h14" /></svg>);
export const ArrowLeftIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M19 12H5m6-6-6 6 6 6" /></svg>);
export const TrashIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6" /></svg>);
export const SendIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z" /></svg>);
export const ReceiptIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1ZM16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 17.5v-11" /></svg>);
export const CheckIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M20 6 9 17l-5-5" /></svg>);
export const ChevronDownIcon = ({ className }: P) => (<svg {...base} className={className}><path d="m6 9 6 6 6-6" /></svg>);
export const BellIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>);
export const BellOffIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M8.7 3A6 6 0 0 1 18 8c0 2.7.4 4.6.9 6M17 17H3s3-2 3-9c0-.5.1-1 .2-1.5M10.3 21a1.94 1.94 0 0 0 3.4 0M2 2l20 20" /></svg>);
export const LogoutIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>);
export const UserIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" /></svg>);
export const DotsVerticalIcon = ({ className }: P) => (<svg {...base} className={className}><circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" /></svg>);
export const PencilIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /></svg>);
export const ArrowUpIcon = ({ className }: P) => (<svg {...base} className={className}><path d="m5 12 7-7 7 7M12 19V5" /></svg>);
export const ArrowDownIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M12 5v14m7-7-7 7-7-7" /></svg>);
export const PrinterIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z" /></svg>);
export const DownloadIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" /></svg>);
