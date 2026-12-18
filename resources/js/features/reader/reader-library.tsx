import { Link } from '@inertiajs/react';
import { Bookmark, BookOpen, Highlighter, NotebookPen } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { ReaderProps } from './types';

function DashboardIcon({
    className = '',
    strokeWidth = 1.6,
}: {
    className?: string;
    strokeWidth?: number;
}) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
            aria-hidden="true"
        >
            <rect x="3" y="3" width="7.5" height="4.5" rx="0.8" />
            <rect x="13.5" y="3" width="7.5" height="9.5" rx="0.8" />
            <rect x="3" y="10.5" width="7.5" height="10.5" rx="0.8" />
            <rect x="13.5" y="15.5" width="7.5" height="5.5" rx="0.8" />
        </svg>
    );
}

export function ReaderBrand({
    dark = false,
    onNavigate,
}: {
    dark?: boolean;
    onNavigate?: () => void;
}) {
    return (
        <Link
            href="/dashboard"
            onClick={onNavigate}
            className={`flex items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#a95624] ${dark ? 'text-stone-100' : 'text-stone-950'}`}
        >
            <img
                src="/images/brand/open-bible-mark-dark-128.png"
                alt=""
                aria-hidden="true"
                className={`size-8 object-contain ${dark ? 'invert' : ''}`}
                width="32"
                height="32"
            />
            <span className="font-serif text-[1.08rem] font-semibold">
                Open Bible
            </span>
        </Link>
    );
}

export function ReaderLibrary({
    activeBookCode,
    books,
    dark = false,
    onNavigate,
}: {
    activeBookCode: string;
    books: ReaderProps['libraryBooks'];
    dark?: boolean;
    onNavigate?: () => void;
}) {
    const booksViewportRef = useRef<HTMLDivElement>(null);
    const activeBookRef = useRef<HTMLAnchorElement>(null);

    useEffect(() => {
        const viewport = booksViewportRef.current;
        const activeBook = activeBookRef.current;
        if (!viewport || !activeBook) return;

        const frame = window.requestAnimationFrame(() => {
            const viewportRect = viewport.getBoundingClientRect();
            const activeBookRect = activeBook.getBoundingClientRect();
            const safeTop = viewportRect.top + 32;
            const safeBottom = viewportRect.bottom - 24;

            if (
                activeBookRect.top >= safeTop &&
                activeBookRect.bottom <= safeBottom
            ) {
                return;
            }

            const centredOffset =
                viewport.scrollTop +
                activeBookRect.top -
                viewportRect.top -
                (viewport.clientHeight - activeBook.offsetHeight) / 2;
            viewport.scrollTo({
                top: Math.max(0, centredOffset),
                behavior: 'auto',
            });
        });

        return () => window.cancelAnimationFrame(frame);
    }, [activeBookCode]);

    const navItems = [
        { icon: DashboardIcon, label: 'Dashboard', href: '/dashboard' },
        { icon: BookOpen, label: 'Read', href: '/books' },
        { icon: NotebookPen, label: 'Notes', href: '/notes' },
        { icon: Highlighter, label: 'Highlights', href: '/highlights' },
        { icon: Bookmark, label: 'Bookmarks', href: '/bookmarks' },
    ] as const;

    return (
        <div
            className={`flex h-full min-h-0 flex-col ${dark ? 'bg-[#191a17] text-stone-100' : 'bg-[#faf8f3]'}`}
        >
            <div className="flex items-center justify-between px-8 pt-7 pb-8">
                <ReaderBrand dark={dark} onNavigate={onNavigate} />
            </div>
            <nav
                className={`px-5 font-serif text-[0.98rem] ${dark ? 'text-stone-300' : 'text-stone-700'}`}
            >
                {navItems.map(({ icon: Icon, label, href }) => {
                    const className = `mb-1 flex w-full cursor-pointer items-center gap-4 rounded-r-xl border-l-2 px-5 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a95624] ${label === 'Read' ? `border-[#b85f28] ${dark ? 'bg-white/8 text-[#e3a06f]' : 'bg-[#f2ece3] text-[#94491e]'}` : 'border-transparent'}`;
                    const content = (
                        <>
                            <Icon className="size-5" strokeWidth={1.6} />
                            {label}
                        </>
                    );

                    return (
                        <Link
                            key={label}
                            href={href}
                            aria-current={label === 'Read' ? 'true' : undefined}
                            onClick={onNavigate}
                            className={className}
                        >
                            {content}
                        </Link>
                    );
                })}
            </nav>
            <div
                className={`mx-10 my-5 border-t ${dark ? 'border-white/12' : 'border-stone-200'}`}
            />
            <div
                ref={booksViewportRef}
                className="min-h-0 flex-1 overflow-y-auto px-8 pb-10"
            >
                {(['old', 'new'] as const).map((testament) => {
                    const testamentBooks = books.filter(
                        (book) => book.testament === testament,
                    );
                    if (testamentBooks.length === 0) return null;

                    return (
                        <section key={testament}>
                            <p
                                className={`sticky top-0 z-10 mb-2 py-2 text-[0.63rem] font-semibold tracking-[0.26em] uppercase ${dark ? 'bg-[#191a17] text-stone-500' : 'bg-[#faf8f3] text-stone-500'}`}
                            >
                                {testament === 'old'
                                    ? 'Old Testament'
                                    : 'New Testament'}
                            </p>
                            <div
                                className={`mb-4 font-serif text-[0.93rem] leading-[1.9] ${dark ? 'text-stone-400' : 'text-stone-600'}`}
                            >
                                {testamentBooks.map((book) => (
                                    <Link
                                        key={book.code}
                                        ref={
                                            book.code === activeBookCode
                                                ? activeBookRef
                                                : undefined
                                        }
                                        href={book.readerUrl}
                                        onClick={onNavigate}
                                        className={`block w-full rounded-lg px-1 text-left ${book.code === activeBookCode ? `font-semibold ${dark ? 'text-stone-100' : 'text-stone-950'}` : dark ? 'hover:text-stone-100' : 'hover:text-stone-950'}`}
                                    >
                                        {book.name}
                                    </Link>
                                ))}
                            </div>
                        </section>
                    );
                })}
            </div>
        </div>
    );
}
