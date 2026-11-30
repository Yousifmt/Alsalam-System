
"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  SidebarTrigger,
} from "@/components/ui/sidebar";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Search, LogOut } from "lucide-react";
import { Input } from "../ui/input";
import { useAuth } from "@/context/auth-context";

function BreadcrumbResponsive() {
    const pathname = usePathname();
    const pathSegments = pathname.split('/').filter(Boolean);

    // Don't show breadcrumbs on the main dashboard page
    if (pathSegments.length <= 1) {
        return null;
    }

    return (
        <Breadcrumb className="hidden md:flex">
            <BreadcrumbList>
                <BreadcrumbItem>
                    <BreadcrumbLink asChild>
                        <Link href="/dashboard">Dashboard</Link>
                    </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                {pathSegments.slice(1).map((segment, index) => {
                    const href = "/" + pathSegments.slice(0, index + 2).join('/');
                    const isLast = index === pathSegments.length - 2;
                    const name = segment.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

                    return (
                        <React.Fragment key={href}>
                            <BreadcrumbItem>
                                {isLast ? (
                                    <BreadcrumbPage>{name}</BreadcrumbPage>
                                ) : (
                                    <BreadcrumbLink asChild>
                                        <Link href={href}>{name}</Link>
                                    </BreadcrumbLink>
                                )}
                            </BreadcrumbItem>
                            {!isLast && <BreadcrumbSeparator />}
                        </React.Fragment>
                    );
                })}
            </BreadcrumbList>
        </Breadcrumb>
    );
}


export function Header() {
    const { logout } = useAuth();
    const router = useRouter();
    const [searchTerm, setSearchTerm] = useState('');

    const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!searchTerm.trim()) return;
        router.push(`/dashboard/search?q=${encodeURIComponent(searchTerm.trim())}`);
    }

    return (
        <header className="sticky top-0 z-10 flex h-16 items-center gap-4 border-b border-border/60 bg-background/75 px-4 shadow-[0_1px_0_0_hsl(var(--border)/0.4),0_8px_24px_-18px_hsl(230_50%_25%/0.35)] backdrop-blur-xl supports-[backdrop-filter]:bg-background/60 md:px-6">
            <div className="flex items-center gap-2">
                <SidebarTrigger className="md:hidden"/>
                <BreadcrumbResponsive />
            </div>

            <div className="flex w-full items-center gap-3 md:ml-auto">
                <form onSubmit={handleSearch} className="ml-auto flex-1 sm:flex-initial">
                    <div className="group relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-accent" />
                        <Input
                            type="search"
                            placeholder="Search quizzes and files..."
                            className="h-10 rounded-full border-border/70 bg-muted/40 pl-9 shadow-inner shadow-black/[0.02] transition-all focus-visible:bg-background focus-visible:ring-accent/40 sm:w-[300px] md:w-[220px] lg:w-[320px]"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </form>
                <Button variant="outline" onClick={logout} className="h-10 rounded-full border-border/70 px-4 hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10">
                  <LogOut className="h-4 w-4 sm:mr-2" />
                  <span className="hidden sm:inline">Logout</span>
                </Button>
            </div>
        </header>
    );
}
