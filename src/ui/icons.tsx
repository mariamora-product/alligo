import type { LucideIcon, LucideProps } from 'lucide-react';
import {
  PhoneCall, MessageCircleWarning, ClockFading, ShieldAlert,
  ArrowRight, Bell, Camera, CarFront, Check, CheckCheck, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Clock,
  ClipboardList, Columns3, Copy, Eye, EyeOff, FilePen, FlaskConical, Headset, House, Inbox, Info, Laptop, List, LocateFixed,
  MapPin, MessageCircleQuestion, MessageSquareWarning, Pencil, Phone, Plus, Repeat, RotateCcw, Search, Send, ShieldCheck,
  CarTaxiFront, ImageOff, Lock, MessageSquare, Timer, Trash2, TriangleAlert, Truck, User, UserCheck, WifiOff, X,
} from 'lucide-react';
import type { StatusIcon } from '../domain/labels';

/**
 * Icons come from Lucide (lucide.dev): 24px grid, 1.75 stroke across the product.
 * The names below are alligo’s own, so screens don’t depend on the library’s naming.
 */
type P = LucideProps & { size?: number };

const wrap = (I: LucideIcon) => {
  const C = ({ size = 20, strokeWidth = 1.75, ...rest }: P) => <I size={size} strokeWidth={strokeWidth} aria-hidden="true" focusable="false" {...rest} />;
  return C;
};

export const IconPin = wrap(MapPin);
export const IconLocate = wrap(LocateFixed);
export const IconPhone = wrap(Phone);
export const IconPhoneCall = wrap(PhoneCall);
// Alerts in the console's Attention column: one family, time is always a clock.
export const IconNoticeAlert = wrap(MessageCircleWarning);
export const IconClockFading = wrap(ClockFading);
export const IconShieldAlert = wrap(ShieldAlert);
export const IconCamera = wrap(Camera);
export const IconTrash = wrap(Trash2);
export const IconReplace = wrap(Repeat);
export const IconCheck = wrap(Check);
export const IconCheckCheck = wrap(CheckCheck);
export const IconX = wrap(X);
export const IconAlertCircle = wrap(CircleAlert);
export const IconAlert = wrap(TriangleAlert);
export const IconInfo = wrap(Info);
export const IconChevronLeft = wrap(ChevronLeft);
export const IconChevronRight = wrap(ChevronRight);
export const IconChevronDown = wrap(ChevronDown);
export const IconEdit = wrap(Pencil);
export const IconSearch = wrap(Search);
export const IconEye = wrap(Eye);
export const IconEyeOff = wrap(EyeOff);
export const IconClock = wrap(Clock);
export const IconTimer = wrap(Timer);
export const IconUser = wrap(User);
// The car from the front: compact in a square tile, and the same view as the taxi (car-taxi-front).
export const IconCar = wrap(CarFront);
export const IconFlask = wrap(FlaskConical);
export const IconReset = wrap(RotateCcw);
export const IconColumns = wrap(Columns3);
export const IconSend = wrap(Send);
export const IconPlus = wrap(Plus);
export const IconShield = wrap(ShieldCheck);
export const IconArrowRight = wrap(ArrowRight);
export const IconList = wrap(List);
export const IconHeadset = wrap(Headset);
export const IconHome = wrap(House);
export const IconSignalOff = wrap(WifiOff);
export const IconBell = wrap(Bell);
export const IconCopy = wrap(Copy);
export const IconMessageAlert = wrap(MessageSquareWarning);
export const IconLaptop = wrap(Laptop);
export const IconTaxi = wrap(CarTaxiFront);
export const IconImageOff = wrap(ImageOff);

// Status glyphs, still used outside the console’s status badges (driver app, overview cards).
export const IconDraft = wrap(FilePen);
export const IconInbox = wrap(Inbox);
export const IconReview = wrap(ClipboardList);
export const IconSummary = wrap(ClipboardList);
export const IconLock = wrap(Lock);
export const IconMessage = wrap(MessageSquare);
export const IconQuestion = wrap(MessageCircleQuestion);
export const IconAssigned = wrap(UserCheck);
export const IconTruck = wrap(Truck);
export const IconDone = wrap(CircleCheck);

export const STATUS_ICON: Record<StatusIcon, (p: P) => React.ReactElement> = {
  draft: IconDraft, inbox: IconInbox, review: IconReview, question: IconQuestion,
  assigned: IconAssigned, truck: IconTruck, here: IconPin, done: IconDone, cancelled: IconX,
};
