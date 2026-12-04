import { forwardRef } from "react";
import * as Phosphor from "@phosphor-icons/react";
import type { GreenIcon, GreenIconProps } from "./green-icons";
export * from "./green-icons";
export type AppIcon = GreenIcon;

// A single, restrained line style for navigation and actions. Tree artwork remains separate.
function lineIcon(name: string, Icon: Phosphor.Icon): GreenIcon {
  const Component = forwardRef<SVGSVGElement, GreenIconProps>(
    ({ size = 20, label, className = "", ...props }, ref) => (
      <Icon ref={ref} size={size} weight="regular" className={`app-icon ${className}`}
        {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true, focusable: false })}
        {...props} data-icon-family="phosphor-line" data-icon-name={name} />
    ),
  );
  Component.displayName = `GreenEdu${name}`;
  return Object.assign(Component, { defaultLabel: name });
}
export const ArrowLeft = lineIcon("ArrowLeft", Phosphor.ArrowLeft);
export const ArrowsDownUp = lineIcon("ArrowsDownUp", Phosphor.ArrowsDownUp);
export const ArrowRight = lineIcon("ArrowRight", Phosphor.ArrowRight);
export const BellRing = lineIcon("BellRinging", Phosphor.BellRinging);
export const Bird = lineIcon("Bird", Phosphor.Bird);
export const BookOpen = lineIcon("BookOpenText", Phosphor.BookOpenText);
export const Check = lineIcon("Check", Phosphor.Check);
export const CheckCircle2 = lineIcon("CheckCircle", Phosphor.CheckCircle);
export const ChevronDown = lineIcon("CaretDown", Phosphor.CaretDown);
export const ClipboardList = lineIcon("ClipboardText", Phosphor.ClipboardText);
export const Clock3 = lineIcon("Clock", Phosphor.Clock);
export const Compass = lineIcon("Compass", Phosphor.Compass);
export const Download = lineIcon("DownloadSimple", Phosphor.DownloadSimple);
export const Eye = lineIcon("Eye", Phosphor.Eye);
export const EyeOff = lineIcon("EyeSlash", Phosphor.EyeSlash);
export const FileText = lineIcon("FileText", Phosphor.FileText);
export const Flower2 = lineIcon("Flower", Phosphor.Flower);
export const History = lineIcon("ClockCounterClockwise", Phosphor.ClockCounterClockwise);
export const LayoutDashboard = lineIcon("SquaresFour", Phosphor.SquaresFour);
export const Leaf = lineIcon("Leaf", Phosphor.Leaf);
export const Lightbulb = lineIcon("Lightbulb", Phosphor.Lightbulb);
export const LockKeyhole = lineIcon("LockKey", Phosphor.LockKey);
export const LogOut = lineIcon("SignOut", Phosphor.SignOut);
export const MessageSquare = lineIcon("ChatCircle", Phosphor.ChatCircle);
export const Pause = lineIcon("Pause", Phosphor.Pause);
export const Pencil = lineIcon("PencilSimple", Phosphor.PencilSimple);
export const Play = lineIcon("Play", Phosphor.Play);
export const Plus = lineIcon("Plus", Phosphor.Plus);
export const RefreshCw = lineIcon("ArrowClockwise", Phosphor.ArrowClockwise);
export const RotateCcw = lineIcon("ArrowCounterClockwise", Phosphor.ArrowCounterClockwise);
export const Search = lineIcon("MagnifyingGlass", Phosphor.MagnifyingGlass);
export const Medal = lineIcon("Medal", Phosphor.Medal);
export const Send = lineIcon("PaperPlaneTilt", Phosphor.PaperPlaneTilt);
export const Settings = lineIcon("GearSix", Phosphor.GearSix);
export const ShieldCheck = lineIcon("ShieldCheck", Phosphor.ShieldCheck);
export const Sparkles = lineIcon("Sparkle", Phosphor.Sparkle);
export const Sprout = lineIcon("Plant", Phosphor.Plant);
export const Sun = lineIcon("Sun", Phosphor.Sun);
export const Target = lineIcon("Target", Phosphor.Target);
export const Ticket = lineIcon("Ticket", Phosphor.Ticket);
export const Trash2 = lineIcon("Trash", Phosphor.Trash);
export const TrendingUp = lineIcon("TrendUp", Phosphor.TrendUp);
export const Trophy = lineIcon("Trophy", Phosphor.Trophy);
export const Upload = lineIcon("UploadSimple", Phosphor.UploadSimple);
export const Users = lineIcon("UsersThree", Phosphor.UsersThree);
export const X = lineIcon("X", Phosphor.X);
export const ClassroomIcon = lineIcon("ChalkboardTeacher", Phosphor.ChalkboardTeacher);
export const Books = lineIcon("Books", Phosphor.Books);
export const GraduationCap = lineIcon("GraduationCap", Phosphor.GraduationCap);
export const Notebook = lineIcon("Notebook", Phosphor.Notebook);
export const UserCircle = lineIcon("UserCircle", Phosphor.UserCircle);
export const TreeIcon = lineIcon("Tree", Phosphor.Tree);
export const HocSinh = lineIcon("Student", Phosphor.Student);
export const KiemTraOnline = lineIcon("ClipboardText", Phosphor.ClipboardText);
export const NganHangCauHoi = lineIcon("Books", Phosphor.Books);
export const QuanLyLop = lineIcon("GearSix", Phosphor.GearSix);
export const SanThuong = lineIcon("Target", Phosphor.Target);
export const VuonCuaLop = lineIcon("Tree", Phosphor.Tree);
