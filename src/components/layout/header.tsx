"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, Loader2, LogOut } from "lucide-react";
import { signOut } from "firebase/auth";

import { useAuth, useUser } from "@/firebase";
import { Button } from "@/components/ui/button";
import { SosDialog } from "@/components/sos-dialog";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { useToast } from "@/hooks/use-toast";

const PAGE_TITLES: Record<string, string> = {
  "/diagnosis": "AI Companion",
  "/journal": "Journal",
  "/habits": "Habit Tracker",
  "/doctors": "Find a Doctor",
  "/records": "Health Records",
  "/account": "My Account",
};

function getPageTitle(pathname: string): string {
  const matchingRoute = Object.keys(PAGE_TITLES).find(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  return matchingRoute ? PAGE_TITLES[matchingRoute] : "Your health space";
}

export default function Header() {
  const { user } = useUser();
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();

  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (isLoggingOut) return;

    setIsLoggingOut(true);

    try {
      await signOut(auth);

      toast({
        title: "Logged out",
        description: "You have been successfully logged out.",
      });

      router.replace("/login");
    } catch (error: unknown) {
      console.error("Logout failed:", error);

      toast({
        variant: "destructive",
        title: "Logout failed",
        description: "Unable to log out. Please try again.",
      });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const pageTitle = getPageTitle(pathname);

  return (
    <header className="sticky top-0 z-40 flex min-h-16 items-center gap-3 border-b border-border/80 bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/85 sm:px-5 lg:px-7">
      <SidebarTrigger
        className="size-10 shrink-0 md:hidden"
        aria-label="Open navigation menu"
      />

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold tracking-[-0.01em] text-foreground sm:text-base">
          {pageTitle}
        </p>
        <p className="hidden text-xs text-muted-foreground sm:block">
          Your personal health space
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <ThemeToggle />

        <SosDialog>
          <Button
            variant="outline"
            size="sm"
            type="button"
            className="h-9 gap-1.5 border-destructive/30 px-2.5 text-destructive hover:border-destructive/50 hover:bg-destructive/5 hover:text-destructive sm:px-3"
            aria-label="Open emergency SOS options"
          >
            <AlertCircle className="size-4" aria-hidden="true" />
            <span>SOS</span>
          </Button>
        </SosDialog>

        {user ? (
          <Button
            onClick={handleLogout}
            variant="ghost"
            size="sm"
            disabled={isLoggingOut}
            type="button"
            className="h-9 gap-1.5 px-2.5 sm:px-3"
          >
            {isLoggingOut ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="size-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {isLoggingOut ? "Logging out…" : "Log out"}
            </span>
            <span className="sr-only sm:hidden">
              {isLoggingOut ? "Logging out" : "Log out"}
            </span>
          </Button>
        ) : (
          <>
            <Button asChild variant="ghost" size="sm">
              <Link href="/login">Log in</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/signup">Sign up</Link>
            </Button>
          </>
        )}
      </div>
    </header>
  );
}
