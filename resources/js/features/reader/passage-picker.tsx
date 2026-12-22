import * as Dialog from '@radix-ui/react-dialog';
import { Check, ChevronDown } from 'lucide-react';
import { useRef, useState } from 'react';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Sheet,
    SheetContent,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import { BOOK_ABBREVIATIONS } from '@/lib/book-abbreviations';
import type { ReaderProps } from './types';

export function PassagePicker({
    book,
    chapter,
    books,
    language,
    disabled,
    onNavigate,
}: {
    book: ReaderProps['book'];
    chapter: string;
    books: ReaderProps['libraryBooks'];
    language: string;
    disabled: boolean;
    onNavigate: (bookCode: string, chapter: string) => void;
}) {
    const isMobile = useIsMobile();
    const [open, setOpen] = useState(false);
    const [bookSheetOpen, setBookSheetOpen] = useState(false);
    const [selectedCode, setSelectedCode] = useState(book.code);
    const selectedBook =
        books.find(({ code }) => code === selectedCode) ?? book;
    const selectedBookButtonRef = useRef<HTMLButtonElement>(null);
    const panel =
        'ob-theme border-[var(--ob-border-strong)] bg-[var(--ob-panel)] text-[var(--ob-ink)]';
    const bookControl =
        'h-11 w-full cursor-pointer justify-between rounded-xl border border-[var(--ob-border-strong)] px-3 font-serif text-base text-[var(--ob-ink)] hover:bg-[var(--ob-soft)] focus-visible:ring-2 focus-visible:ring-[#a95624]';

    return (
        <Dialog.Root
            modal={false}
            open={open && !disabled}
            onOpenChange={(nextOpen) => {
                setOpen(nextOpen);
                if (nextOpen) setSelectedCode(book.code);
                else setBookSheetOpen(false);
            }}
        >
            <div className="min-w-0 md:relative">
                <Dialog.Trigger
                    disabled={disabled}
                    title={
                        disabled
                            ? 'Close comparison to change chapter'
                            : undefined
                    }
                    aria-label={`Chapter: ${book.name} ${chapter}`}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-full border border-[var(--ob-border-strong)] py-2 ps-4 pe-3 text-left font-serif text-lg font-semibold transition hover:border-[#b58a68] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--reader-accent)] disabled:cursor-not-allowed disabled:opacity-45 max-sm:gap-1 max-sm:px-3"
                >
                    <span className="min-w-0 truncate">
                        <span className="sm:hidden">
                            {(language.startsWith('en') &&
                                BOOK_ABBREVIATIONS[book.code]) ||
                                book.name}{' '}
                            {chapter}
                        </span>
                        <span className="hidden sm:inline">
                            {book.name} {chapter}
                        </span>
                    </span>
                    <ChevronDown
                        aria-hidden="true"
                        className="size-4 shrink-0 opacity-70"
                    />
                </Dialog.Trigger>

                <Dialog.Content
                    aria-describedby={undefined}
                    className={`absolute inset-x-2 top-full z-30 mt-2 rounded-2xl border px-4 py-3 shadow-[0_18px_55px_rgba(45,35,25,0.2)] md:start-0 md:end-auto md:w-[19rem] md:px-3 ${panel}`}
                >
                    <Dialog.Title className="sr-only">
                        Choose a passage
                    </Dialog.Title>
                    {isMobile ? (
                        <Sheet
                            open={bookSheetOpen}
                            onOpenChange={setBookSheetOpen}
                        >
                            <SheetTrigger asChild>
                                <button
                                    type="button"
                                    aria-label={`Book: ${selectedBook.name}`}
                                    className={`flex items-center gap-3 ${bookControl}`}
                                >
                                    <span className="truncate">
                                        {selectedBook.name}
                                    </span>
                                    <ChevronDown
                                        aria-hidden="true"
                                        className="size-4 shrink-0 opacity-70"
                                    />
                                </button>
                            </SheetTrigger>
                            <SheetContent
                                side="bottom"
                                aria-describedby={undefined}
                                onOpenAutoFocus={(event) => {
                                    const selected =
                                        selectedBookButtonRef.current;
                                    if (!selected) return;
                                    event.preventDefault();
                                    selected.focus({ preventScroll: true });
                                    selected.scrollIntoView({
                                        block: 'center',
                                        behavior: 'instant',
                                    });
                                }}
                                className={`max-h-[75dvh] gap-0 rounded-t-2xl pb-[env(safe-area-inset-bottom)] motion-reduce:animate-none ${panel}`}
                            >
                                <SheetTitle className="shrink-0 px-5 py-4 font-serif text-lg text-[var(--ob-ink)]">
                                    Choose a book
                                </SheetTitle>
                                <ul className="min-h-0 overflow-y-auto overscroll-contain px-3 pb-3">
                                    {books.map(({ code, name }) => {
                                        const selected =
                                            code === selectedBook.code;
                                        return (
                                            <li key={code}>
                                                <button
                                                    type="button"
                                                    ref={
                                                        selected
                                                            ? selectedBookButtonRef
                                                            : undefined
                                                    }
                                                    aria-pressed={selected}
                                                    onClick={() => {
                                                        setSelectedCode(code);
                                                        setBookSheetOpen(false);
                                                    }}
                                                    className={`flex min-h-14 w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-3.5 text-left font-serif text-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#a95624] ${selected ? 'bg-[var(--ob-soft)] font-semibold' : 'hover:bg-[var(--ob-soft)]'}`}
                                                >
                                                    {name}
                                                    {selected && (
                                                        <Check
                                                            aria-hidden="true"
                                                            className="size-4 shrink-0"
                                                        />
                                                    )}
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </SheetContent>
                        </Sheet>
                    ) : (
                        <Select
                            value={selectedBook.code}
                            onValueChange={setSelectedCode}
                        >
                            <SelectTrigger
                                aria-label={`Book: ${selectedBook.name}`}
                                className={bookControl}
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent
                                align="start"
                                avoidCollisions
                                className={`z-[60] rounded-xl ${panel}`}
                            >
                                {books.map(({ code, name }) => (
                                    <SelectItem
                                        key={code}
                                        value={code}
                                        className="cursor-pointer font-serif"
                                    >
                                        {name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}
                    <div
                        role="group"
                        aria-label={`${selectedBook.name} chapters`}
                        className="mt-3 grid max-h-[min(18rem,40dvh)] grid-cols-6 gap-2 overflow-y-auto overscroll-contain p-0.5"
                    >
                        {Array.from(
                            { length: selectedBook.chapterCount },
                            (_, index) => {
                                const number = String(index + 1);
                                const current =
                                    selectedBook.code === book.code &&
                                    number === chapter;
                                return (
                                    <button
                                        key={number}
                                        type="button"
                                        aria-label={`${selectedBook.name} ${number}`}
                                        aria-current={
                                            current ? 'page' : undefined
                                        }
                                        onClick={() => {
                                            setOpen(false);
                                            onNavigate(
                                                selectedBook.code,
                                                number,
                                            );
                                        }}
                                        className={`grid aspect-square w-full cursor-pointer place-items-center rounded-lg font-serif text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-[#a95624] ${current ? 'bg-[#a95624] text-white dark:bg-[#f29a5a] dark:text-[#201d19]' : 'bg-[var(--ob-soft)] hover:bg-[#e5ceb1] dark:hover:bg-white/20'}`}
                                    >
                                        {number}
                                    </button>
                                );
                            },
                        )}
                    </div>
                </Dialog.Content>
            </div>
        </Dialog.Root>
    );
}
