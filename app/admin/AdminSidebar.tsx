'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, 
  ChevronRight,
  Languages,
  BookOpen,
  MessageSquare,
  BookMarked,
  Images,
  Newspaper,
  Inbox,
  Menu,
  X,
  ArrowLeft
} from 'lucide-react';

interface AdminSidebarProps {
  userEmail: string;
  language?: 'ko' | 'en';
}

export default function AdminSidebar({ userEmail, language = 'ko' }: AdminSidebarProps) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  const menuItems = [
    { id: 'dashboard', label: '대시보드', icon: LayoutDashboard, href: '/admin' },
    { id: 'languages', label: '언어 관리', icon: Languages, href: '/admin/languages' },
    { id: 'words', label: '단어 관리', icon: BookOpen, href: '/admin/words' },
    { id: 'sentences', label: '문장 관리', icon: MessageSquare, href: '/admin/sentences' },
    { id: 'bundles', label: '번들 관리', icon: BookMarked, href: '/admin/bundles' },
    { id: 'blog', label: '블로그 관리', icon: Newspaper, href: '/admin/blog' },
    { id: 'feedback', label: '피드백 관리', icon: Inbox, href: '/admin/feedback' },
    { id: 'assets', label: '에셋 관리', icon: Images, href: '/admin/assets' },
  ];

  return (
    <>
      {/* Mobile Toggle Button (Floating Action Button) */}
      <button 
        onClick={() => setIsOpen(!isOpen)}
        aria-label={isOpen ? '메뉴 닫기' : '메뉴 열기'}
        className={`md:hidden fixed bottom-6 right-6 p-4 bg-editorial-primary hover:bg-editorial-primaryHover dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk text-white rounded-full shadow-lg transition-colors ${isOpen ? 'z-[65]' : 'z-[55]'}`}
      >
        {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
      </button>

      {/* Sidebar Overlay for Mobile */}
      {isOpen && (
        <div 
          className="md:hidden fixed inset-0 bg-editorial-ink/40 backdrop-blur-[1px] z-[50]"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar Content */}
      <div className={`
        fixed left-0 top-0 h-full w-64 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLowest border-r border-editorial-border dark:border-editorial-darkBorder overflow-y-auto z-[60] transition-transform duration-300 flex flex-col
        md:top-[5rem] md:h-[calc(100vh-5rem)] md:z-40
        ${isOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0 md:shadow-none'}
      `}>
        <div className="p-4 border-b border-editorial-border dark:border-editorial-darkBorder">
          <h2 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">운영관리</h2>
          <p className="font-mono text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted mt-1 break-all">{userEmail}</p>
        </div>
        
        <nav className="p-4 space-y-1.5 flex-1">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === '/admin'
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={() => setIsOpen(false)}
                className={`
                  flex items-center gap-3 px-4 py-3 rounded-lg transition-colors
                  ${isActive 
                    ? 'bg-editorial-secondaryBg dark:bg-editorial-darkSecondaryBg text-editorial-secondaryInk dark:text-editorial-darkSecondaryInk font-semibold' 
                    : 'text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:bg-editorial-surfaceMid/70 hover:text-editorial-primary dark:hover:bg-editorial-darkSurface dark:hover:text-editorial-darkPrimary'}
                `}
              >
                <Icon className="w-5 h-5" />
                <span className="flex-1 text-sm">{item.label}</span>
                {isActive && <ChevronRight className="w-4 h-4" />}
              </Link>
            );
          })}
        </nav>
        
        <div className="p-4 border-t border-editorial-border dark:border-editorial-darkBorder mt-auto">
          <Link
            href="/"
            className="flex items-center gap-3 px-4 py-3 text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:bg-editorial-surfaceMid/70 dark:hover:bg-editorial-darkSurface rounded-lg transition-colors group"
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            <span className="font-medium text-sm">
              {language === 'ko' ? '사이트로 돌아가기' : 'Back to site'}
            </span>
          </Link>
        </div>
      </div>
    </>
  );
}
