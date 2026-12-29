import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';

export interface PassageVerse {
    chapter: string;
    number: string;
    text: string;
}

function passageContent(
    verses: PassageVerse[],
    showChapters: boolean,
): ReactNode {
    return verses.map((verse) => (
        <p
            key={`${verse.chapter}:${verse.number}`}
            className="grid grid-cols-[2.75rem_1fr] gap-3"
        >
            <span className="pt-1 font-sans text-xs font-semibold text-[var(--ob-muted)]">
                {showChapters
                    ? `${verse.chapter}:${verse.number}`
                    : verse.number}
            </span>
            <span>{verse.text}</span>
        </p>
    ));
}

export function ScriptureDrawer({
    id,
    open,
    label,
    context,
    readerUrl,
    verses,
    selectedText,
    navigation,
    passageKey,
    error,
    showChapters = false,
    returnFocus,
    onClose,
}: {
    id?: string;
    open: boolean;
    label: string;
    context: string;
    readerUrl: string;
    verses: PassageVerse[];
    selectedText?: string | null;
    navigation?: ReactNode;
    passageKey?: number;
    error?: boolean;
    showChapters?: boolean;
    returnFocus?: HTMLElement | null;
    onClose: () => void;
}) {
    return (
        <Sheet
            open={open}
            onOpenChange={(next) => {
                if (!next) onClose();
            }}
        >
            <SheetContent
                id={id}
                side="right"
                aria-describedby={undefined}
                onCloseAutoFocus={(event) => {
                    if (!returnFocus?.isConnected) return;
                    event.preventDefault();
                    returnFocus.focus({ preventScroll: true });
                }}
                className="ob-theme z-[85] w-[min(46rem,94vw)] gap-0 border-[var(--ob-border)] bg-[var(--ob-panel)] text-[var(--ob-ink)] sm:max-w-none motion-reduce:animate-none"
            >
                <header className="flex shrink-0 items-start justify-between gap-6 border-b border-[var(--ob-border)] px-6 py-6 pr-12 sm:px-9">
                    <div>
                        <p className="font-sans text-[0.64rem] font-semibold tracking-[0.22em] text-[var(--ob-muted)] uppercase">
                            {context}
                        </p>
                        <SheetTitle className="mt-2 font-serif text-3xl font-black text-[var(--ob-ink)]">
                            {label}
                        </SheetTitle>
                    </div>
                </header>
                {navigation}
                <div
                    key={passageKey}
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-8 sm:px-9 sm:py-10"
                >
                    {selectedText ? (
                        <blockquote className="border-l-2 border-[#b66b36] pl-5 font-serif text-xl leading-9 text-[var(--ob-ink)] italic">
                            “{selectedText}”
                        </blockquote>
                    ) : verses.length ? (
                        <div className="grid gap-5 font-serif text-xl leading-9 text-[var(--ob-ink)]">
                            {passageContent(verses, showChapters)}
                        </div>
                    ) : error ? (
                        <p className="font-serif text-[var(--ob-muted-soft)] italic">
                            The passage could not be loaded just now.
                        </p>
                    ) : (
                        <div
                            className="grid gap-5"
                            aria-label="Preparing passage"
                        >
                            {[72, 91, 83, 65].map((width) => (
                                <div
                                    key={width}
                                    className="h-5 animate-pulse rounded-full bg-[var(--ob-soft)]"
                                    style={{
                                        width: `${width}%`,
                                    }}
                                />
                            ))}
                        </div>
                    )}
                </div>
                <footer className="shrink-0 border-t border-[var(--ob-border)] bg-[var(--ob-soft)] px-6 py-5 sm:px-9">
                    <Link
                        href={readerUrl}
                        className="inline-flex w-full items-center justify-center gap-3 rounded-xl bg-[#a95624] px-5 py-3.5 font-serif text-base font-semibold text-white shadow-[0_8px_22px_rgba(133,70,31,0.2)] transition hover:bg-[#8f471d] hover:shadow-[0_10px_26px_rgba(133,70,31,0.28)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7f3e19] sm:w-auto"
                    >
                        Open in the full reader
                        <span aria-hidden="true">→</span>
                    </Link>
                </footer>
            </SheetContent>
        </Sheet>
    );
}
