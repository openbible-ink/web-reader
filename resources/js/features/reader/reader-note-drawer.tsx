import {
    type ReaderProps,
    type ScriptureNote,
    type NoteAnchor,
    type NoteAnchorType,
} from '@/features/reader/types';
import { type Dispatch, type SetStateAction, type ReactNode } from 'react';
import {
    BookOpen,
    Minimize2,
    Maximize2,
    X,
    Pencil,
    Plus,
    Trash2,
    Save,
} from 'lucide-react';
import { type ReadingItem } from '@/features/reader/scripture-content';
import { type InlineNode, type NoteNode } from '@open-bible/usfm-parser';
import { notePreview } from '@/features/reader/reader-ui';
import { Link } from '@inertiajs/react';
import CustomSelect from '@/components/custom-select';
import NoteEditor from '@/components/note-editor';
import NoteTagsInput from '@/components/note-tags-input';

interface ReaderNoteDrawerProps {
    closeNoteDrawer: () => void;
    noteClosing: boolean;
    noteExpanded: boolean;
    book: ReaderProps['book'];
    chapter: string;
    noteMode: 'list' | 'create' | 'edit';
    noteList: ScriptureNote[];
    setNoteReferenceOpen: Dispatch<SetStateAction<boolean>>;
    noteReferenceOpen: boolean;
    setNoteExpanded: Dispatch<SetStateAction<boolean>>;
    noteReference: string;
    noteAnchor: NoteAnchor;
    notePassage: ReadingItem[];
    renderInlineSequence: (
        nodes: InlineNode[],
        onFootnoteClick?: (note: NoteNode, trigger: HTMLButtonElement) => void,
        onStrongWordClick?: (
            strong: string,
            surface: string,
            trigger: HTMLElement,
        ) => void,
    ) => ReactNode;
    beginEditNote: (note: ScriptureNote, expanded?: boolean) => void;
    noteListAnchor: NoteAnchor | undefined;
    beginCreateNote: (anchor: NoteAnchor) => void;
    updateNoteAnchorType: (type: NoteAnchorType) => void;
    noteTitle: string;
    setNoteTitleAutomatic: Dispatch<SetStateAction<boolean>>;
    setNoteTitle: Dispatch<SetStateAction<string>>;
    noteOriginVerse: string | undefined;
    verseNumbers: string[];
    updateNoteRange: (edge: 'start' | 'end', value: string) => void;
    noteBody: string;
    setNoteBody: Dispatch<SetStateAction<string>>;
    noteProcessing: boolean;
    libraryBooks: ReaderProps['libraryBooks'];
    edition: ReaderProps['edition'];
    noteTagNames: string[];
    setNoteTagNames: Dispatch<SetStateAction<string[]>>;
    noteTags: string[];
    noteError: string | undefined;
    editingNote: ScriptureNote | undefined;
    removeNote: (note: ScriptureNote) => void;
    saveNote: () => void;
}

export default function ReaderNoteDrawer({
    closeNoteDrawer,
    noteClosing,
    noteExpanded,
    book,
    chapter,
    noteMode,
    noteList,
    setNoteReferenceOpen,
    noteReferenceOpen,
    setNoteExpanded,
    noteReference,
    noteAnchor,
    notePassage,
    renderInlineSequence,
    beginEditNote,
    noteListAnchor,
    beginCreateNote,
    updateNoteAnchorType,
    noteTitle,
    setNoteTitleAutomatic,
    setNoteTitle,
    noteOriginVerse,
    verseNumbers,
    updateNoteRange,
    noteBody,
    setNoteBody,
    noteProcessing,
    libraryBooks,
    edition,
    noteTagNames,
    setNoteTagNames,
    noteTags,
    noteError,
    editingNote,
    removeNote,
    saveNote,
}: ReaderNoteDrawerProps) {
    return (
        <>
            <button
                type="button"
                aria-label="Close note drawer"
                onClick={closeNoteDrawer}
                className={`fixed inset-0 z-[75] cursor-default bg-black/20 transition-[opacity,backdrop-filter] duration-300 motion-reduce:transition-none ${noteClosing ? 'opacity-0' : 'opacity-100'}`}
                style={{
                    backdropFilter: noteClosing
                        ? 'blur(0px) grayscale(0%)'
                        : 'blur(2px) grayscale(55%)',
                }}
            />
            <aside
                aria-label="Notes"
                className={`fixed inset-y-0 left-0 z-[80] flex w-full animate-in flex-col border-r border-stone-200 bg-[#fffdf9] text-stone-900 shadow-[18px_0_60px_rgba(30,25,20,0.22)] transition-[transform,max-width] duration-300 ease-out slide-in-from-left motion-reduce:transition-none ${noteExpanded ? 'max-w-none' : 'max-w-[440px]'} ${noteClosing ? '-translate-x-full' : 'translate-x-0'}`}
            >
                <header
                    className={`border-b border-stone-200 ${noteExpanded ? 'px-5 py-4 md:px-10 lg:px-16' : 'px-5 py-4'}`}
                >
                    <div
                        className={`flex items-center justify-between ${noteExpanded ? 'mx-auto w-full max-w-5xl' : ''}`}
                    >
                        <div>
                            <p className="font-sans text-[0.65rem] font-semibold tracking-[0.22em] text-[#9a5428] uppercase">
                                {book.name} {chapter}
                            </p>
                            <h2 className="mt-1 font-serif text-2xl">
                                {noteMode === 'list'
                                    ? `${noteList.length} ${noteList.length === 1 ? 'note' : 'notes'} here`
                                    : noteMode === 'edit'
                                      ? 'Edit note'
                                      : 'New note'}
                            </h2>
                        </div>
                        <div className="flex items-center gap-1.5">
                            {noteMode !== 'list' && (
                                <>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setNoteReferenceOpen(
                                                (open) => !open,
                                            )
                                        }
                                        className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full px-3 font-sans text-sm text-stone-600 hover:bg-stone-100 hover:text-stone-950 focus-visible:outline-2 focus-visible:outline-[#9a5428]"
                                        aria-expanded={noteReferenceOpen}
                                        aria-controls="note-scripture-reference"
                                    >
                                        <BookOpen className="size-4" />
                                        <span className="hidden sm:inline">
                                            View passage
                                        </span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setNoteExpanded(
                                                (expanded) => !expanded,
                                            );
                                            setNoteReferenceOpen(false);
                                        }}
                                        className="hidden size-10 cursor-pointer place-items-center rounded-full hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-[#9a5428] sm:grid"
                                        aria-label={
                                            noteExpanded
                                                ? 'Exit fullscreen writing'
                                                : 'Expand writing area'
                                        }
                                        title={
                                            noteExpanded
                                                ? 'Exit fullscreen'
                                                : 'Write fullscreen'
                                        }
                                    >
                                        {noteExpanded ? (
                                            <Minimize2 className="size-5" />
                                        ) : (
                                            <Maximize2 className="size-5" />
                                        )}
                                    </button>
                                </>
                            )}
                            <button
                                type="button"
                                onClick={closeNoteDrawer}
                                className="grid size-10 cursor-pointer place-items-center rounded-full hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-[#9a5428]"
                                aria-label="Close notes"
                            >
                                <X className="size-5" />
                            </button>
                        </div>
                    </div>
                </header>

                {noteReferenceOpen && noteMode !== 'list' && (
                    <section
                        id="note-scripture-reference"
                        className={`z-10 border-b border-stone-200 bg-[#f7efe3] shadow-[0_18px_45px_rgba(60,45,30,0.13)] ${noteExpanded ? 'absolute top-[89px] right-6 w-[min(28rem,calc(100%-3rem))] rounded-2xl border md:right-10' : ''}`}
                        aria-label={`Passage: ${noteReference}`}
                    >
                        <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-3">
                            <div>
                                <p className="font-sans text-[0.62rem] font-semibold tracking-[0.2em] text-[#9a5428] uppercase">
                                    Attached passage
                                </p>
                                <h3 className="mt-1 font-serif text-lg font-semibold">
                                    {noteAnchor.sectionTitle ?? noteReference}
                                </h3>
                                {noteAnchor.sectionTitle && (
                                    <p className="mt-0.5 font-sans text-xs text-stone-500">
                                        {noteReference}
                                    </p>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => setNoteReferenceOpen(false)}
                                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-[#9a5428]"
                                aria-label="Close passage"
                            >
                                <X className="size-4" />
                            </button>
                        </div>
                        <div className="max-h-[45vh] overflow-y-auto border-t border-[#dfcdb7] px-5 py-4 font-serif text-[0.98rem] leading-7 text-stone-700">
                            {noteAnchor.selectedText ? (
                                <blockquote className="border-l-2 border-[#b66b36] pl-4 italic">
                                    “{noteAnchor.selectedText}”
                                </blockquote>
                            ) : notePassage.length ? (
                                <div className="grid gap-3">
                                    {notePassage.map((item) =>
                                        item.kind === 'verse' ? (
                                            <p
                                                key={item.key}
                                                className="grid grid-cols-[1.75rem_1fr] gap-2"
                                            >
                                                <span className="pt-0.5 font-sans text-xs text-[#9a5428]">
                                                    {item.number}
                                                </span>
                                                <span>
                                                    {renderInlineSequence(
                                                        item.content,
                                                    )}
                                                </span>
                                            </p>
                                        ) : null,
                                    )}
                                </div>
                            ) : (
                                <p className="text-stone-500 italic">
                                    The attached passage will appear here once
                                    selected.
                                </p>
                            )}
                        </div>
                    </section>
                )}

                {noteMode === 'list' ? (
                    <div className="flex-1 overflow-y-auto p-5">
                        <p className="mb-4 font-serif text-sm leading-6 text-stone-500">
                            {noteList.length === 1
                                ? 'A note is attached here. Open it to read or edit, or create another note at the same location.'
                                : 'Several notes are attached here. Choose one to read or edit, or create another at the same location.'}
                        </p>
                        <div className="grid gap-3">
                            {noteList.map((note) => (
                                <article
                                    key={note.id}
                                    className="overflow-hidden rounded-2xl border border-stone-200 bg-stone-50/70 transition hover:border-[#c99d78] hover:bg-[#fbf5eb]"
                                >
                                    <div className="p-4">
                                        <h3 className="font-serif text-lg font-semibold">
                                            <Link
                                                href={`/notes/${note.id}`}
                                                className="rounded-sm underline decoration-stone-400 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a5428]"
                                            >
                                                {note.title}
                                            </Link>
                                        </h3>
                                        {note.selectedText && (
                                            <p className="mt-2 border-l-2 border-[#c99d78] pl-3 font-serif text-sm text-stone-500 italic">
                                                “{note.selectedText}”
                                            </p>
                                        )}
                                        <p className="mt-2 line-clamp-3 font-serif text-sm leading-6 text-stone-600">
                                            {notePreview(note.bodyMarkdown)}
                                        </p>
                                    </div>
                                    <div className="note-card-actions flex items-center justify-end border-t border-stone-200 px-3 py-2">
                                        <Link
                                            href={`/notes/${note.id}`}
                                            className="note-card-action inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-2 font-serif text-sm font-semibold text-stone-700 hover:bg-white hover:text-stone-950 focus-visible:bg-white focus-visible:outline-2 focus-visible:outline-[#9a5428]"
                                        >
                                            <BookOpen className="size-4" />
                                            Read
                                        </Link>
                                        <span
                                            aria-hidden="true"
                                            className="note-card-action-separator mx-1 h-5 w-px bg-stone-300"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => beginEditNote(note)}
                                            className="note-card-action inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-2 font-serif text-sm font-semibold text-stone-700 hover:bg-white hover:text-stone-950 focus-visible:bg-white focus-visible:outline-2 focus-visible:outline-[#9a5428]"
                                        >
                                            <Pencil className="size-4" />
                                            Edit
                                        </button>
                                    </div>
                                </article>
                            ))}
                        </div>
                        <button
                            type="button"
                            onClick={() =>
                                noteListAnchor &&
                                beginCreateNote(noteListAnchor)
                            }
                            disabled={!noteListAnchor}
                            className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full bg-positive px-5 py-2.5 font-serif text-sm font-semibold text-positive-foreground hover:bg-positive-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-positive"
                        >
                            <Plus className="size-4" /> Create note
                        </button>
                    </div>
                ) : (
                    <div
                        className={`flex-1 overflow-y-auto ${noteExpanded ? 'px-5 py-8 md:px-10 lg:px-16' : 'px-5 py-5'}`}
                    >
                        <div
                            className={
                                noteExpanded ? 'mx-auto w-full max-w-5xl' : ''
                            }
                        >
                            {noteAnchor.selectedText && (
                                <blockquote className="mb-5 border-l-2 border-[#b66b36] bg-[#f7efe3] px-4 py-3 font-serif text-sm leading-6 text-stone-600">
                                    “{noteAnchor.selectedText}”
                                </blockquote>
                            )}
                            <div
                                className={
                                    noteExpanded
                                        ? 'mb-6 grid gap-5 md:grid-cols-[15rem_minmax(0,1fr)] md:items-end'
                                        : ''
                                }
                            >
                                {noteAnchor.type !== 'selection' && (
                                    <div
                                        className={`${noteExpanded ? '' : 'mb-4'} grid gap-1.5 font-sans text-xs font-semibold tracking-wide text-stone-500 uppercase`}
                                    >
                                        <span>Attach to</span>
                                        <CustomSelect
                                            label="Attach to"
                                            value={noteAnchor.type}
                                            onChange={(value) =>
                                                updateNoteAnchorType(
                                                    value as NoteAnchorType,
                                                )
                                            }
                                            options={[
                                                {
                                                    value: 'verse',
                                                    label: 'This verse',
                                                },
                                                {
                                                    value: 'range',
                                                    label: 'Verse range',
                                                },
                                                {
                                                    value: 'section',
                                                    label: 'This section',
                                                },
                                            ]}
                                            triggerClassName="min-h-[54px] px-4 py-3 font-serif text-lg font-normal tracking-normal normal-case"
                                        />
                                    </div>
                                )}
                                <label className="grid gap-1.5 font-sans text-xs font-semibold tracking-wide text-stone-500 uppercase">
                                    Title
                                    <input
                                        value={noteTitle}
                                        onChange={(event) => {
                                            setNoteTitleAutomatic(false);
                                            setNoteTitle(event.target.value);
                                        }}
                                        maxLength={180}
                                        autoFocus
                                        placeholder="Give this note a title"
                                        className="rounded-xl border border-stone-300 bg-white px-4 py-3 font-serif text-lg font-normal tracking-normal text-stone-900 normal-case outline-none focus:border-[#9a5428] focus:ring-2 focus:ring-[#9a5428]/15"
                                    />
                                </label>
                            </div>
                            {noteAnchor.type === 'range' && (
                                <div className="mb-6 grid gap-4 rounded-2xl border border-stone-200 bg-[#faf5ec] p-4 sm:grid-cols-2">
                                    <div className="grid gap-1.5 font-sans text-xs font-semibold tracking-wide text-stone-500 uppercase">
                                        <span>Start verse</span>
                                        <CustomSelect
                                            label="Start verse"
                                            value={
                                                noteAnchor.verseStart ??
                                                noteOriginVerse ??
                                                verseNumbers[0] ??
                                                ''
                                            }
                                            onChange={(value) =>
                                                updateNoteRange('start', value)
                                            }
                                            options={verseNumbers.map(
                                                (verse) => ({
                                                    value: verse,
                                                    label: `Verse ${verse}`,
                                                }),
                                            )}
                                            triggerClassName="font-serif text-sm font-normal tracking-normal normal-case"
                                        />
                                    </div>
                                    <div className="grid gap-1.5 font-sans text-xs font-semibold tracking-wide text-stone-500 uppercase">
                                        <span>End verse</span>
                                        <CustomSelect
                                            label="End verse"
                                            value={
                                                noteAnchor.verseEnd ??
                                                noteAnchor.verseStart ??
                                                ''
                                            }
                                            onChange={(value) =>
                                                updateNoteRange('end', value)
                                            }
                                            options={verseNumbers
                                                .slice(
                                                    Math.max(
                                                        0,
                                                        verseNumbers.indexOf(
                                                            noteAnchor.verseStart ??
                                                                '',
                                                        ),
                                                    ),
                                                )
                                                .map((verse) => ({
                                                    value: verse,
                                                    label: `Verse ${verse}`,
                                                }))}
                                            triggerClassName="font-serif text-sm font-normal tracking-normal normal-case"
                                        />
                                    </div>
                                </div>
                            )}
                            <div className="mt-4">
                                <span className="mb-1.5 block font-sans text-xs font-semibold tracking-wide text-stone-500 uppercase">
                                    Note
                                </span>
                                <NoteEditor
                                    value={noteBody}
                                    onChange={setNoteBody}
                                    disabled={noteProcessing}
                                    expanded={noteExpanded}
                                    scriptureBooks={libraryBooks.map(
                                        (item) => ({
                                            code: item.code,
                                            name: item.name,
                                            chapterCount: item.chapterCount,
                                            editionSlug: edition.slug,
                                        }),
                                    )}
                                />
                                <p className="mt-2 font-sans text-xs text-stone-500">
                                    Use the toolbar or Markdown shortcuts such
                                    as <code>##</code>, <code>**bold**</code>,
                                    lists, and quotes.
                                </p>
                            </div>
                            <div className="mt-5">
                                <NoteTagsInput
                                    value={noteTagNames}
                                    onChange={setNoteTagNames}
                                    suggestions={noteTags}
                                    disabled={noteProcessing}
                                />
                            </div>
                            {noteError && (
                                <p
                                    role="alert"
                                    className="mt-4 text-sm text-red-700"
                                >
                                    {noteError}
                                </p>
                            )}
                        </div>
                    </div>
                )}

                {noteMode !== 'list' && (
                    <footer
                        className={`flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 bg-stone-50/90 px-5 py-4 ${noteExpanded ? 'md:px-10 lg:px-16' : ''}`}
                    >
                        {editingNote && (
                            <button
                                type="button"
                                onClick={() => removeNote(editingNote)}
                                className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-3 font-serif text-sm font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-700"
                            >
                                <Trash2 className="size-4" /> Delete
                            </button>
                        )}
                        <button
                            type="button"
                            disabled={noteProcessing}
                            onClick={saveNote}
                            className={`ml-auto inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-positive px-5 py-3 font-serif text-sm font-semibold text-positive-foreground hover:bg-positive-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-positive disabled:opacity-55 ${noteExpanded ? 'min-w-40' : ''}`}
                        >
                            <Save className="size-4" />{' '}
                            {noteProcessing ? 'Saving…' : 'Save note'}
                        </button>
                    </footer>
                )}
            </aside>
        </>
    );
}
