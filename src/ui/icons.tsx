import type { SVGProps } from 'react';
import type { StatusIcon } from '../domain/labels';

/** 24px stroke icons, 1.75 stroke, square caps to match the brand's defined terminals. */
type P = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 20, children, ...rest }: P & { children: React.ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}
      strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true" focusable="false" {...rest}>
      {children}
    </svg>
  );
}

export const IconPin = (p: P) => base({ ...p, children: <><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></> });
export const IconLocate = (p: P) => base({ ...p, children: <><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="1.5" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></> });
export const IconPhone = (p: P) => base({ ...p, children: <path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2Z" /> });
export const IconCamera = (p: P) => base({ ...p, children: <><path d="M3 7h4l2-3h6l2 3h4v13H3Z" /><circle cx="12" cy="13" r="3.5" /></> });
export const IconTrash = (p: P) => base({ ...p, children: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /> });
export const IconReplace = (p: P) => base({ ...p, children: <path d="M4 12a8 8 0 0 1 13.7-5.6L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15M4 20v-5h5" /> });
export const IconCheck = (p: P) => base({ ...p, children: <path d="m5 12.5 4.5 4.5L19 7.5" /> });
export const IconX = (p: P) => base({ ...p, children: <path d="M6 6l12 12M18 6 6 18" /> });
export const IconAlertCircle = (p: P) => base({ ...p, children: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.5v.5" /></> });
export const IconAlert = (p: P) => base({ ...p, children: <><path d="M12 3 2 20h20Z" /><path d="M12 10v4M12 17v.5" /></> });
export const IconInfo = (p: P) => base({ ...p, children: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.5" /></> });
export const IconChevronLeft = (p: P) => base({ ...p, children: <path d="m15 5-7 7 7 7" /> });
export const IconChevronRight = (p: P) => base({ ...p, children: <path d="m9 5 7 7-7 7" /> });
export const IconChevronDown = (p: P) => base({ ...p, children: <path d="m5 9 7 7 7-7" /> });
export const IconEdit = (p: P) => base({ ...p, children: <path d="M4 20h4L19 9l-4-4L4 16Z M13 7l4 4" /> });
export const IconSearch = (p: P) => base({ ...p, children: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></> });
export const IconClock = (p: P) => base({ ...p, children: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></> });
export const IconUser = (p: P) => base({ ...p, children: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></> });
export const IconCar = (p: P) => base({ ...p, children: <><path d="M5 16H2v-4l3-1 3-4h7l4 4h2l1 1v4h-2" /><path d="M9 16h6" /><path d="M9 7.5V11h9" /><circle cx="7" cy="16.5" r="2" /><circle cx="17" cy="16.5" r="2" /></> });
export const IconFlask = (p: P) => base({ ...p, children: <path d="M9 3h6M10 3v6L4 20h16L14 9V3M7 15h10" /> });
export const IconReset = (p: P) => base({ ...p, children: <path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.5M4 4v4.5h4.5" /> });
export const IconColumns = (p: P) => base({ ...p, children: <><rect x="3" y="4" width="18" height="16" /><path d="M10 4v16" /></> });
export const IconSend = (p: P) => base({ ...p, children: <path d="M3 11 21 3l-8 18-2-8Z M11 13l10-10" /> });
export const IconPlus = (p: P) => base({ ...p, children: <path d="M12 5v14M5 12h14" /> });
export const IconShield = (p: P) => base({ ...p, children: <path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6Z" /> });
export const IconArrowRight = (p: P) => base({ ...p, children: <path d="M4 12h15M13 6l6 6-6 6" /> });
export const IconList = (p: P) => base({ ...p, children: <path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1" /> });
export const IconHeadset = (p: P) => base({ ...p, children: <><path d="M4 14v-2a8 8 0 0 1 16 0v2" /><rect x="3" y="13" width="4" height="6" /><rect x="17" y="13" width="4" height="6" /><path d="M19 19v1a2 2 0 0 1-2 2h-4" /></> });
export const IconHome = (p: P) => base({ ...p, children: <><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" /></> });
/** Wi-Fi with a slash: the most widely recognised "no connection" symbol. */
export const IconSignalOff = (p: P) => base({ ...p, children: <><path d="M12 20h.01" /><path d="M8.5 16.43a5 5 0 0 1 7 0" /><path d="M5 12.86a10 10 0 0 1 5.17-2.69" /><path d="M19 12.86a10 10 0 0 0-2-1.52" /><path d="M2 8.82a15 15 0 0 1 4.18-2.64" /><path d="M22 8.82a15 15 0 0 0-11.29-3.76" /><path d="m2 2 20 20" /></> });
export const IconBell = (p: P) => base({ ...p, children: <><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4Z" /><path d="M10 21h4" /></> });
export const IconCopy = (p: P) => base({ ...p, children: <><rect x="8" y="8" width="12" height="12" /><path d="M4 16V4h12" /></> });

// Status glyphs: each state has its own shape, so status never depends on colour.
export const IconDraft = (p: P) => base({ ...p, children: <><path d="M6 3h8l4 4v14H6Z" /><path d="M14 3v4h4" /></> });
export const IconInbox = (p: P) => base({ ...p, children: <><path d="M3 13h5l1.5 3h5L16 13h5" /><path d="M5 5h14l2 8v7H3v-7Z" /></> });
export const IconReview = (p: P) => base({ ...p, children: <><path d="M8 4H5v17h14V4h-3" /><rect x="8" y="2.5" width="8" height="3" /><path d="M8.5 12.5l2.5 2.5 4.5-4.5" /></> });
export const IconQuestion = (p: P) => base({ ...p, children: <><path d="M4 4h16v12H9l-5 4Z" /><path d="M10 8.5a2 2 0 1 1 3 1.7c-.7.4-1 .8-1 1.6M12 13.5v.5" /></> });
export const IconAssigned = (p: P) => base({ ...p, children: <><circle cx="9" cy="8" r="3.5" /><path d="M3 20a6 6 0 0 1 12 0" /><path d="m15.5 11 2 2 4-4" /></> });
export const IconTruck = (p: P) => base({ ...p, children: <><path d="M2 6h11v10H2ZM13 9h4l4 4v3h-8" /><circle cx="6" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" /></> });
export const IconDone = (p: P) => base({ ...p, children: <><circle cx="12" cy="12" r="9" /><path d="m7.5 12.5 3 3 6-6.5" /></> });

export const STATUS_ICON: Record<StatusIcon, (p: P) => React.ReactElement> = {
  draft: IconDraft, inbox: IconInbox, review: IconReview, question: IconQuestion,
  assigned: IconAssigned, truck: IconTruck, done: IconDone, cancelled: IconX,
};
