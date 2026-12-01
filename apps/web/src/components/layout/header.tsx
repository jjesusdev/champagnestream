"use client";

import { Search, Menu, X, User, Settings, LogOut, Heart, History, Tv } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import { cn } from "@repo/ui/lib/utils";
import { signOut, useSession } from "next-auth/react";

const NAV_ITEMS = [
  { href: "/home", label: "Home", icon: null },
  { href: "/movies", label: "Movies", icon: null },
  { href: "/shows", label: "Shows", icon: null },
  { href: "/anime", label: "Anime", icon: null },
  { href: "/live-tv", label: "Live TV", icon: Tv },
];

const USER_ITEMS = [
  { href: "/profile", label: "Profile", icon: User },
  { href: "/profile/favorites", label: "My List", icon: Heart },
  { href: "/profile/history", label: "History", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Header() {
  const { data: session, status } = useSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setSearchOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-watched-dark/95 backdrop-blur-md border-b border-watched-border">
      <div className="max-w-full mx-auto px-4 md:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-8">
            <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setMobileMenuOpen(true)} aria-label="Open menu">
              <Menu className="w-6 h-6 text-white" />
            </Button>

            <Link href="/home" className="flex items-center gap-2" aria-label="watched home">
              <div className="w-8 h-8 rounded-lg bg-watched-red flex items-center justify-center">
                <Tv className="w-5 h-5 text-white" />
              </div>
              <span className="font-display text-xl font-bold text-white hidden sm:block">watched</span>
            </Link>

            <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="px-3 py-2 text-sm font-medium text-white/70 hover:text-white transition-colors rounded-md hover:bg-white/5"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative" ref={searchRef}>
              <Button
                variant="ghost"
                size="icon"
                className="hidden sm:flex"
                onClick={() => setSearchOpen(!searchOpen)}
                aria-label="Search"
                aria-expanded={searchOpen}
              >
                <Search className="w-5 h-5 text-white/70 hover:text-white" />
              </Button>

              {searchOpen && (
                <div className="absolute right-0 top-full mt-2 w-80 md:w-96 bg-watched-card border border-watched-border rounded-xl shadow-lg p-4 animate-in z-50">
                  <form action="/search" className="flex gap-2">
                    <label htmlFor="header-search" className="sr-only">Search movies, shows, anime</label>
                    <input
                      id="header-search"
                      type="search"
                      name="q"
                      placeholder="Search movies, shows, anime..."
                      className="flex-1 bg-watched-dark border border-watched-border rounded-lg px-4 py-2 text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-watched-red"
                      autoFocus
                    />
                    <Button type="submit" variant="watched" size="sm">
                      Search
                    </Button>
                  </form>
                  <p className="mt-3 text-xs text-white/50 text-center">Press <kbd className="px-1.5 py-0.5 bg-watched-dark border border-watched-border rounded">⌘K</kbd> to focus</p>
                </div>
              )}
            </div>

            {status === "loading" ? (
              <div className="w-10 h-10 rounded-full bg-watched-card animate-pulse" />
            ) : session ? (
              <div className="relative" ref={userMenuRef}>
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative"
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  aria-label="User menu"
                  aria-expanded={userMenuOpen}
                >
                  <div className="w-10 h-10 rounded-full bg-watched-red/20 flex items-center justify-center overflow-hidden ring-2 ring-watched-red/50">
                    {session.user?.image ? (
                      <img src={session.user.image} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-5 h-5 text-watched-red" />
                    )}
                  </div>
                </Button>

                {userMenuOpen && (
                  <div className="absolute right-0 top-full mt-2 w-56 bg-watched-card border border-watched-border rounded-xl shadow-lg py-2 animate-in z-50">
                    <div className="px-4 py-3 border-b border-watched-border">
                      <p className="font-medium text-white truncate">{session.user?.name || "User"}</p>
                      <p className="text-xs text-white/50 truncate">{session.user?.email}</p>
                    </div>
                    <nav className="py-2">
                      {USER_ITEMS.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          className="flex items-center gap-3 px-4 py-2 text-sm text-white/70 hover:text-white hover:bg-white/5 transition-colors"
                          onClick={() => setUserMenuOpen(false)}
                        >
                          <item.icon className="w-5 h-5" />
                          {item.label}
                        </Link>
                      ))}
                      <hr className="my-2 border-watched-border" />
                      <Button
                        variant="ghost"
                        className="w-full justify-start px-4 py-2 text-sm text-white/70 hover:text-white hover:bg-white/5"
                        onClick={() => signOut({ callbackUrl: "/home" })}
                      >
                        <LogOut className="w-5 h-5 mr-3" />
                        Sign out
                      </Button>
                    </nav>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link href="/auth/signin">
                  <Button variant="ghost" size="sm">Sign In</Button>
                </Link>
                <Link href="/auth/register">
                  <Button variant="watched" size="sm">Get Started</Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/80" onClick={() => setMobileMenuOpen(false)} />
          <div className="absolute right-0 top-0 bottom-0 w-80 max-w-full bg-watched-dark border-l border-watched-border shadow-xl animate-in">
            <div className="p-4 border-b border-watched-border flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">Menu</h2>
              <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(false)}>
                <X className="w-6 h-6 text-white" />
              </Button>
            </div>
            <nav className="p-4 space-y-2">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-3 px-4 py-3 text-lg font-medium text-white/70 hover:text-white hover:bg-white/5 transition-colors rounded-lg"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}