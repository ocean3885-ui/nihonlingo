'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { createClient } from '@/lib/supabase/client';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { User as UserIcon, BarChart3, LogOut, Sun, Moon, Menu, X } from 'lucide-react';

interface Props {
  isLoggedIn: boolean;
  userEmail: string | null;
  isAdmin: boolean;
  language?: 'ko' | 'en';
}

const translations = {
  ko: {
    study: '학습하기',
    create: '생성',
    board: '게시판',
    admin: '관리자',
    login: '로그인',
    myAccount: '내 계정',
    bundles: '번들',
    pricing: '요금제',
    profile: '프로필',
    progress: '학습 리포트',
    logout: '로그아웃',
  },
  en: {
    study: 'Learn',
    create: 'Create',
    board: 'Board',
    admin: 'Admin',
    login: 'Login',
    myAccount: 'My Account',
    bundles: 'Bundles',
    pricing: 'Pricing',
    profile: 'Profile',
    progress: 'Progress',
    logout: 'Logout',
  }
};

export default function HeaderClient({ isLoggedIn, userEmail, isAdmin, language = 'ko' }: Props) {
  const t = translations[language];
  const userDisplayName = userEmail?.split('@')[0] || null;
  const supabase = createClient();
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const isActiveNavItem = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleLogout = async () => {
    try {
      const logoutRes = await fetch('/api/auth/logout', { method: 'POST' });
      if (!logoutRes.ok) throw new Error('로그아웃 처리 실패');
      await supabase.auth.signOut();
      window.location.href = '/';
    } catch (err) {
      console.error(err);
      alert(language === 'ko' ? '로그아웃 중 오류 발생' : 'Error during logout.');
    }
  };

  const handleLangUpdate = (newLang: 'ko' | 'en') => {
    document.cookie = `lb_display_language=${newLang}; path=/; max-age=31536000`;
    router.refresh();
  };

  if (!mounted) return <div className="h-20 bg-editorial-bg dark:bg-editorial-darkBg border-b border-editorial-border dark:border-editorial-darkBorder" />;

  return (
    <header className="sticky top-0 z-50 w-full bg-editorial-bg/95 dark:bg-editorial-darkBg/95 backdrop-blur-md border-b border-editorial-border dark:border-editorial-darkBorder transition-colors duration-300">
      <div className="max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-16 h-20 flex items-center justify-between gap-4">

        {/* Left: Logo */}
        <Link href="/" prefetch={false} className="flex items-center gap-2.5 shrink-0 active:scale-95 transition-transform group">
          <span className="w-9 h-9 rounded bg-editorial-primary dark:bg-editorial-darkPrimary text-white dark:text-editorial-darkPrimaryInk flex items-center justify-center font-editorial text-lg font-semibold leading-none transition-colors group-hover:bg-editorial-primaryHover dark:group-hover:opacity-90">
            に
          </span>
          <span className="font-editorial text-2xl font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk group-hover:text-editorial-primary dark:group-hover:text-editorial-darkPrimary transition-colors">
            NihonLingo
          </span>
        </Link>

        {/* Center: Desktop Nav */}
        <nav className="hidden md:flex items-center gap-2">
          {[
            { name: t.study, href: '/learn' },
            { name: t.bundles, href: '/bundles' },
            { name: t.pricing, href: '/pricing' },
            ...(isAdmin ? [{ name: t.admin, href: '/admin' }] : [])
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              className={`px-4 py-2.5 rounded-full text-[15px] leading-none tracking-[-0.01em] transition-all duration-150 active:scale-95 ${isActiveNavItem(item.href)
                ? 'font-semibold bg-editorial-secondaryBg text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk'
                : 'font-medium text-editorial-inkMuted hover:bg-editorial-surfaceMid/70 hover:text-editorial-primary dark:text-editorial-darkInkMuted dark:hover:bg-editorial-darkSurface dark:hover:text-editorial-darkPrimary'
                }`}
            >
              {item.name}
            </Link>
          ))}
        </nav>

        {/* Right: Actions */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Language Toggle (Switch Style) */}
          <button
            type="button"
            onClick={() => handleLangUpdate(language === 'ko' ? 'en' : 'ko')}
            className="hidden sm:flex items-center bg-editorial-surfaceLow dark:bg-editorial-darkSurface p-1 rounded-full border border-editorial-border dark:border-editorial-darkBorder cursor-pointer hover:border-editorial-primary/40 dark:hover:border-editorial-darkPrimary/40 transition-colors group"
            title={language === 'ko' ? 'Switch to English' : '한국어로 변경'}
          >
            <span
              className={`font-mono text-[10px] font-semibold px-2.5 py-1 rounded-full transition-all ${language === 'ko' ? 'bg-editorial-surface dark:bg-editorial-darkSurfaceHigh text-editorial-primary dark:text-editorial-darkPrimary shadow-sm' : 'text-editorial-inkMuted/70 group-hover:text-editorial-ink dark:text-editorial-darkInkMuted/70 dark:group-hover:text-editorial-darkInk'}`}
            >
              KO
            </span>
            <span
              className={`font-mono text-[10px] font-semibold px-2.5 py-1 rounded-full transition-all ${language === 'en' ? 'bg-editorial-surface dark:bg-editorial-darkSurfaceHigh text-editorial-primary dark:text-editorial-darkPrimary shadow-sm' : 'text-editorial-inkMuted/70 group-hover:text-editorial-ink dark:text-editorial-darkInkMuted/70 dark:group-hover:text-editorial-darkInk'}`}
            >
              EN
            </span>
          </button>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            aria-label={resolvedTheme === 'dark' ? (language === 'ko' ? '라이트 모드로 전환' : 'Switch to light mode') : (language === 'ko' ? '다크 모드로 전환' : 'Switch to dark mode')}
            className="w-9 h-9 rounded-full bg-editorial-surfaceLow dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder hover:border-editorial-primary/40 dark:hover:border-editorial-darkPrimary/40 flex items-center justify-center transition-colors text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:text-editorial-primary dark:hover:text-editorial-darkPrimary"
          >
            {resolvedTheme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {/* User Account / Login */}
          <div className="h-6 w-px bg-editorial-border dark:bg-editorial-darkBorder hidden sm:block mx-0.5" />

          {isLoggedIn ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 p-1 pl-1 pr-3 rounded-full bg-editorial-surfaceLow dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder hover:border-editorial-primary/40 dark:hover:border-editorial-darkPrimary/40 transition-all active:scale-95">
                  <div className="w-7 h-7 rounded-full bg-editorial-primary dark:bg-editorial-darkPrimary flex items-center justify-center text-white dark:text-editorial-darkPrimaryInk">
                    <UserIcon size={14} strokeWidth={2.5} />
                  </div>
                  <span className="hidden sm:inline text-xs font-semibold text-editorial-ink dark:text-editorial-darkInk max-w-[100px] truncate">{userDisplayName}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="mt-2 w-56 rounded-lg border border-editorial-border bg-editorial-bg/95 p-2 shadow-lg shadow-editorial-ink/10 backdrop-blur-xl dark:border-editorial-darkBorder dark:bg-editorial-darkSurface/95 dark:shadow-black/40"
              >
                <DropdownMenuLabel className="rounded-md bg-editorial-surface px-3 py-2.5 dark:bg-editorial-darkSurfaceLow">
                  <span className="block font-sans text-[11px] font-semibold tracking-wide text-editorial-primary dark:text-editorial-darkPrimary">
                    {t.myAccount}
                  </span>
                  <span className="mt-1 block truncate text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">
                    {userDisplayName}
                  </span>
                </DropdownMenuLabel>

                <DropdownMenuSeparator className="mx-1 my-2 bg-editorial-border dark:bg-editorial-darkBorder" />

                <DropdownMenuItem asChild>
                  <Link
                    href="/profile"
                    prefetch={false}
                    className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-editorial-ink transition-colors hover:bg-editorial-secondaryBg/60 hover:text-editorial-secondaryInk focus:bg-editorial-secondaryBg/60 focus:text-editorial-secondaryInk dark:text-editorial-darkInk dark:hover:bg-editorial-darkSecondaryBg/50 dark:hover:text-editorial-darkSecondaryInk dark:focus:bg-editorial-darkSecondaryBg/50 dark:focus:text-editorial-darkSecondaryInk"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-editorial-secondaryBg text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk">
                      <UserIcon size={16} strokeWidth={2.5} />
                    </span>
                    <span>{t.profile}</span>
                  </Link>
                </DropdownMenuItem>

                <DropdownMenuItem asChild>
                  <Link
                    href="/learn/progress"
                    prefetch={false}
                    className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-editorial-ink transition-colors hover:bg-editorial-secondaryBg/60 hover:text-editorial-secondaryInk focus:bg-editorial-secondaryBg/60 focus:text-editorial-secondaryInk dark:text-editorial-darkInk dark:hover:bg-editorial-darkSecondaryBg/50 dark:hover:text-editorial-darkSecondaryInk dark:focus:bg-editorial-darkSecondaryBg/50 dark:focus:text-editorial-darkSecondaryInk"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-editorial-tertiaryBg text-editorial-tertiaryInk dark:bg-editorial-darkTertiaryBg dark:text-editorial-darkTertiaryInk">
                      <BarChart3 size={16} strokeWidth={2.5} />
                    </span>
                    <span>{t.progress}</span>
                  </Link>
                </DropdownMenuItem>

                <DropdownMenuSeparator className="mx-1 my-2 bg-editorial-border dark:bg-editorial-darkBorder" />

                <DropdownMenuItem
                  onClick={handleLogout}
                  className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-editorial-primary transition-colors hover:bg-editorial-secondaryBg focus:bg-editorial-secondaryBg focus:text-editorial-secondaryInk dark:text-editorial-darkPrimary dark:hover:bg-editorial-darkSecondaryBg/60 dark:focus:bg-editorial-darkSecondaryBg/60"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-editorial-secondaryBg text-editorial-primary dark:bg-editorial-darkSecondaryBg/60 dark:text-editorial-darkPrimary">
                    <LogOut size={16} strokeWidth={2.5} />
                  </span>
                  <span>{t.logout}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Link
              href={`/auth/login?redirectTo=${encodeURIComponent(pathname)}`}
              className="bg-editorial-primary hover:bg-editorial-primaryHover dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90 text-white px-5 py-2 rounded-full text-[15px] font-medium leading-none transition-all active:scale-95"
            >
              {t.login}
            </Link>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label={language === 'ko' ? '메뉴 열기' : 'Toggle menu'}
            className="md:hidden p-2 text-editorial-inkMuted dark:text-editorial-darkInkMuted"
          >
            {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div className="md:hidden border-t border-editorial-border dark:border-editorial-darkBorder bg-editorial-bg dark:bg-editorial-darkBg animate-in slide-in-from-top duration-200">
          <nav className="flex flex-col p-4 gap-2">
            {[
              { name: t.study, href: '/learn' },
              { name: t.bundles, href: '/bundles' },
              { name: t.pricing, href: '/pricing' },
              ...(isAdmin ? [{ name: t.admin, href: '/admin' }] : [])
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`rounded-lg px-4 py-3 text-base transition-colors ${isActiveNavItem(item.href)
                  ? 'font-semibold bg-editorial-secondaryBg text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk'
                  : 'font-medium text-editorial-ink hover:bg-editorial-surfaceLow dark:text-editorial-darkInk dark:hover:bg-editorial-darkSurface'
                  }`}
              >
                {item.name}
              </Link>
            ))}
            <div className="h-px bg-editorial-border dark:bg-editorial-darkBorder my-2" />
            <div className="flex items-center justify-between px-2">
              <span className="text-sm font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted">{language === 'ko' ? '언어 설정' : 'Language Settings'}</span>
              <button
                type="button"
                onClick={() => handleLangUpdate(language === 'ko' ? 'en' : 'ko')}
                className="flex bg-editorial-surfaceLow dark:bg-editorial-darkSurface p-1 rounded-full border border-editorial-border dark:border-editorial-darkBorder"
              >
                <span className={`font-mono px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${language === 'ko' ? 'bg-editorial-surface dark:bg-editorial-darkSurfaceHigh text-editorial-primary dark:text-editorial-darkPrimary shadow-sm' : 'text-editorial-inkMuted dark:text-editorial-darkInkMuted'}`}>KO</span>
                <span className={`font-mono px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${language === 'en' ? 'bg-editorial-surface dark:bg-editorial-darkSurfaceHigh text-editorial-primary dark:text-editorial-darkPrimary shadow-sm' : 'text-editorial-inkMuted dark:text-editorial-darkInkMuted'}`}>EN</span>
              </button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
