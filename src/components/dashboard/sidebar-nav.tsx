
"use client";
import Image from "next/image";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, FileText, ClipboardList, Sparkles, LogOut, Users, Moon, Sun, BrainCircuit, FlaskConical, ClipboardPen } from "lucide-react";
import {
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "next-themes";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useLoading } from "@/context/loading-context";
import { useEffect, useState } from "react";

const baseStudentItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/quizzes", label: "Quizzes", icon: ClipboardList },
  { href: "/dashboard/files", label: "Files", icon: FileText },
  { href: "/dashboard/activities", label: "Activities", icon: ClipboardPen },
  { href: "/dashboard/labs", label: "Labs", icon: FlaskConical },
  { href: "/dashboard/questions-analyzer", label: "Al-Salam Questions Analyzer", icon: BrainCircuit },
];


const baseAdminItems = [
  { href: "/dashboard", label: "Dashboard", icon: Users },
  { href: "/dashboard/quizzes", label: "Manage Quizzes", icon: ClipboardList },
  { href: "/dashboard/files", label: "Manage Files", icon: FileText },
  { href: "/dashboard/activities", label: "Activities", icon: ClipboardPen },
  { href: "/dashboard/labs", label: "Labs", icon: FlaskConical },
  { href: "/dashboard/questions-analyzer", label: "Al-Salam Questions Analyzer", icon: BrainCircuit },
];


const adminMenuItems = [
  { href: "/dashboard/ai-quiz-generator", label: "AI Quiz Generator", icon: Sparkles },
];

function ThemeToggle() {
    const { setTheme, theme } = useTheme();
    const [mounted, setMounted] = useState(false);
    
    useEffect(() => {
        setMounted(true);
    }, []);

    if (!mounted) {
        return null;
    }

    const isDark = theme === 'dark';

    return (
       <div className="flex h-10 items-center justify-between rounded-lg px-3 hover:bg-white/[0.06] group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:h-8 group-data-[collapsible=icon]:w-8">
            <div className="flex items-center gap-2 text-sidebar-foreground group-data-[collapsible=icon]:hidden">
                <Sun className={`h-5 w-5 transition-colors ${!isDark ? 'text-sidebar-primary' : ''}`} />
                <Label htmlFor="dark-mode-switch" className="flex-grow text-sm font-normal text-sidebar-foreground">
                    Theme
                </Label>
                 <Moon className={`h-5 w-5 transition-colors ${isDark ? 'text-sidebar-primary' : ''}`} />
            </div>
             <Switch 
                id="dark-mode-switch"
                checked={isDark}
                onCheckedChange={(checked) => setTheme(checked ? 'dark' : 'light')}
                className="group-data-[collapsible=icon]:hidden"
            />
            <div className="hidden group-data-[collapsible=icon]:flex items-center justify-center">
                 <SidebarMenuButton onClick={() => setTheme(isDark ? 'light' : 'dark')} tooltip={{ children: `Switch to ${isDark ? 'light' : 'dark'} mode` }}>
                    <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                    <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
                    <span className="sr-only">Toggle theme</span>
                </SidebarMenuButton>
            </div>
       </div>
    )
}

/** Active item: soft orange wash, an orange bar on the left and an orange icon. */
const ITEM_CLASS =
  "relative h-10 rounded-lg px-3 text-[13.5px] text-sidebar-foreground/80 transition-colors hover:bg-white/[0.06] hover:text-white " +
  "data-[active=true]:bg-gradient-to-r data-[active=true]:from-sidebar-primary/20 data-[active=true]:to-white/[0.03] data-[active=true]:font-semibold data-[active=true]:text-white " +
  "data-[active=true]:shadow-[inset_0_0_0_1px_hsl(var(--sidebar-primary)/0.25)] data-[active=true]:[&>svg]:text-sidebar-primary " +
  "before:absolute before:left-0 before:top-1/2 before:h-5 before:w-[3px] before:-translate-y-1/2 before:rounded-r-full before:bg-sidebar-primary before:opacity-0 before:transition-opacity data-[active=true]:before:opacity-100 " +
  "group-data-[collapsible=icon]:before:hidden";

export function SidebarNav() {
  const pathname = usePathname();
  const { role, logout, profile, user } = useAuth();
  const { setIsLoading } = useLoading();
  const { isMobile, setOpenMobile } = useSidebar();

  const isAdmin = role === "admin";
  const menuItems = isAdmin ? baseAdminItems : baseStudentItems;
  const displayName = profile?.name || user?.displayName || "Welcome";
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  const handleLinkClick = (href: string) => {
    // on a phone the menu is a slide-over panel: close it once a page is picked
    if (isMobile) setOpenMobile(false);
    if (pathname !== href) {
      setIsLoading(true);
    }
  };

  const renderItems = (items: typeof baseStudentItems) =>
    items.map((item) => (
      <SidebarMenuItem key={item.href}>
        <SidebarMenuButton
          asChild
          isActive={pathname.startsWith(item.href) && (item.href !== "/dashboard" || pathname === "/dashboard")}
          tooltip={{ children: item.label }}
          onClick={() => handleLinkClick(item.href)}
          className={ITEM_CLASS}
        >
          <Link href={item.href}>
            <item.icon />
            <span>{item.label}</span>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    ));

  return (
    <>
      <SidebarHeader className="p-4 pb-3">
        <Link href="/dashboard" className="flex items-center gap-3" onClick={() => handleLinkClick("/dashboard")}>
          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full ring-2 ring-white/15 ring-offset-2 ring-offset-sidebar group-data-[collapsible=icon]:h-8 group-data-[collapsible=icon]:w-8 group-data-[collapsible=icon]:ring-0">
            <Image src="/images/logo.png" alt="Al-Salam Training Center logo" fill className="object-contain" sizes="48px" priority />
          </div>
          <div className="leading-tight group-data-[collapsible=icon]:hidden">
            <div className="font-headline text-lg font-bold text-sidebar-primary">Al-Salam</div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-sidebar-foreground/60">Training Center</div>
          </div>
        </Link>
      </SidebarHeader>

      <div className="mx-4 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent group-data-[collapsible=icon]:mx-2" />

      <SidebarContent className="px-2 py-3">
        <SidebarGroup className="p-0">
          <SidebarGroupLabel className="px-3 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-sidebar-foreground/45">
            {isAdmin ? "Manage" : "Learn"}
          </SidebarGroupLabel>
          <SidebarMenu className="gap-1">{renderItems(menuItems)}</SidebarMenu>
        </SidebarGroup>

        {isAdmin && (
          <SidebarGroup className="mt-2 p-0">
            <SidebarGroupLabel className="px-3 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-sidebar-foreground/45">
              Tools
            </SidebarGroupLabel>
            <SidebarMenu className="gap-1">{renderItems(adminMenuItems)}</SidebarMenu>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter className="gap-2 p-3">
        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.05] p-2.5 group-data-[collapsible=icon]:hidden">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sidebar-primary to-amber-300 text-sm font-bold text-[hsl(230_50%_18%)]">
            {initials || "?"}
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-semibold text-white">{displayName}</span>
            <span className="block text-[11px] uppercase tracking-wider text-sidebar-foreground/55">{isAdmin ? "Admin" : "Student"}</span>
          </span>
        </div>
        <SidebarMenu className="gap-1">
          <SidebarMenuItem>
            <ThemeToggle />
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={logout} tooltip={{ children: "Logout" }} className="h-10 rounded-lg px-3 text-sidebar-foreground/80 hover:bg-red-500/15 hover:text-red-200">
              <LogOut />
              <span>Logout</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </>
  );
}
