// src/app/dashboard/_client.tsx
"use client";

import type { PropsWithChildren } from "react";
import { SidebarProvider, Sidebar, SidebarInset } from "@/components/ui/sidebar";
import { SidebarNav } from "@/components/dashboard/sidebar-nav";
import { Header } from "@/components/dashboard/header";
import { LoadingProvider, useLoading } from "@/context/loading-context";
import { Loader2 } from "lucide-react";

function DashboardMainContent({ children }: PropsWithChildren) {
  const { isLoading } = useLoading();

  return (
    <main className="relative flex-1 overflow-y-auto bg-[radial-gradient(ellipse_80%_50%_at_100%_0%,hsl(var(--accent)/0.06),transparent_60%),radial-gradient(ellipse_60%_40%_at_0%_100%,hsl(230_60%_50%/0.05),transparent_60%)] p-4 md:p-6 lg:p-8">
      {isLoading && (
        <div className="absolute inset-0 z-50 flex h-full w-full items-center justify-center bg-background/80 backdrop-blur-sm">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      )}
      {children}
    </main>
  );
}

export default function DashboardClient({ children }: PropsWithChildren) {
  return (
    <LoadingProvider>
      <SidebarProvider>
        <Sidebar>
          <SidebarNav />
        </Sidebar>
        <SidebarInset className="flex min-w-0 flex-col">
          <Header />
          <DashboardMainContent>{children}</DashboardMainContent>
        </SidebarInset>
      </SidebarProvider>
    </LoadingProvider>
  );
}
