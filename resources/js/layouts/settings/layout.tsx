import { Link } from '@inertiajs/react';
import { Palette, ShieldCheck, UserRound } from 'lucide-react';
import type { PropsWithChildren } from 'react';
import SavedItemsPageShell from '@/components/saved-items-page-shell';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { edit as editAppearance } from '@/routes/appearance';
import { edit as editProfile } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';

const settingsNavigation = [
    { label: 'Profile', href: editProfile(), icon: UserRound },
    { label: 'Security', href: editSecurity(), icon: ShieldCheck },
    { label: 'Appearance', href: editAppearance(), icon: Palette },
];

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentOrParentUrl } = useCurrentUrl();

    return (
        <SavedItemsPageShell active="dashboard">
            <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
                <header>
                    <p className="text-xs font-semibold tracking-[0.22em] text-[#8d765e] uppercase dark:text-[#c4a27e]">
                        Your account
                    </p>
                    <h1 className="mt-2 font-serif text-5xl font-black tracking-[-0.05em] sm:text-6xl">
                        Account settings
                    </h1>
                    <p className="mt-3 max-w-xl font-serif text-lg leading-7 text-[#776e63] dark:text-stone-400">
                        Manage your profile, sign-in security, and reading
                        environment.
                    </p>
                </header>

                <div className="mt-9 grid gap-5 lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start">
                    <nav
                        aria-label="Account settings"
                        className="flex gap-2 overflow-x-auto rounded-2xl border border-[var(--ob-border)] bg-[#f2eadf] p-2 dark:border-stone-700 dark:bg-[#24231f] lg:sticky lg:top-5 lg:flex-col"
                    >
                        {settingsNavigation.map(
                            ({ label, href, icon: Icon }) => {
                                const active = isCurrentOrParentUrl(href);
                                return (
                                    <Link
                                        key={label}
                                        href={href}
                                        aria-current={
                                            active ? 'page' : undefined
                                        }
                                        className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 font-serif text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a672d] ${active ? 'bg-[var(--ob-panel)] font-semibold text-[var(--ob-ink)] shadow-sm dark:bg-stone-700 dark:text-stone-50' : 'text-[var(--ob-muted)] hover:bg-[var(--ob-panel)]/60 hover:text-[var(--ob-ink)] dark:text-stone-400 dark:hover:bg-[var(--ob-panel)]/8 dark:hover:text-stone-100'}`}
                                    >
                                        <Icon className="size-4 stroke-[1.7]" />
                                        {label}
                                    </Link>
                                );
                            },
                        )}
                    </nav>

                    <section className="rounded-3xl border border-[var(--ob-border)] bg-[var(--ob-panel)] p-6 shadow-[0_22px_55px_-42px_rgba(55,40,25,0.72)] dark:border-stone-700 dark:bg-[#24231f] dark:shadow-black/40 sm:p-8 [&_input]:rounded-xl [&_input]:border-[#d4c9bb] [&_input]:bg-[var(--ob-panel)]/75 dark:[&_input]:border-stone-600 dark:[&_input]:bg-black/20 [&_label]:font-serif">
                        {children}
                    </section>
                </div>
            </main>
        </SavedItemsPageShell>
    );
}
