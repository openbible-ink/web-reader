import { Form, Head, usePage } from '@inertiajs/react';
import { ArrowRight, AtSign, UserRound } from 'lucide-react';
import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import type { Auth } from '@/types';

type PageProps = { auth: Auth };

const fieldClassName =
    'h-12 rounded-xl border-[#d4ccc0] bg-[var(--ob-panel)]/70 px-4 font-serif text-[15px] shadow-none placeholder:text-[#9b958c] focus-visible:border-[#95682d] focus-visible:ring-[#b37b32]/20';

export default function Onboarding() {
    const { auth } = usePage<PageProps>().props;

    return (
        <>
            <Head title="Make Open Bible yours" />
            <main className="ob-theme relative grid min-h-svh place-items-center overflow-hidden bg-[#f1eadf] px-5 py-10 text-[var(--ob-ink)] dark:bg-[#171713] dark:text-stone-100">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_82%_12%,rgba(184,92,38,0.16),transparent_34%),radial-gradient(circle_at_12%_90%,rgba(92,112,76,0.18),transparent_36%)]" />
                <section className="relative w-full max-w-xl rounded-[2rem] border border-[var(--ob-border-strong)] bg-[var(--ob-panel)]/95 p-7 shadow-[0_28px_80px_-45px_rgba(54,37,20,0.7)] backdrop-blur sm:p-10 dark:border-stone-700 dark:bg-[#24231f]/95 dark:shadow-black/60">
                    <img
                        src="/images/brand/open-bible-mark-dark-128.png"
                        alt=""
                        className="h-14 w-auto dark:invert"
                    />
                    <p className="mt-7 text-[11px] font-semibold tracking-[0.24em] text-[#9a672d] uppercase dark:text-[#d4a977]">
                        Welcome to Open Bible
                    </p>
                    <h1 className="mt-2 font-serif text-5xl leading-[0.96] font-black tracking-[-0.055em] sm:text-6xl">
                        Make it yours.
                    </h1>
                    <p className="mt-4 max-w-lg font-serif text-base leading-7 text-[var(--ob-muted)] dark:text-stone-400">
                        Choose the public username attached to your notes and
                        study activity. You can change it later in your profile.
                    </p>

                    <div className="mt-5 rounded-xl border border-[#e1d7ca] bg-[#f6efe4] px-4 py-3 font-serif text-sm text-[var(--ob-muted)] dark:border-stone-700 dark:bg-black/15 dark:text-stone-400">
                        Signed in as <strong>{auth.user.email}</strong>
                    </div>

                    <Form
                        action="/onboarding"
                        method="patch"
                        className="mt-7 grid gap-5"
                    >
                        {({ processing, errors }) => (
                            <>
                                <div className="grid gap-2">
                                    <Label htmlFor="username">Username</Label>
                                    <div className="relative">
                                        <AtSign className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-[#8f8376]" />
                                        <Input
                                            id="username"
                                            name="username"
                                            required
                                            autoFocus
                                            autoComplete="username"
                                            minLength={3}
                                            maxLength={30}
                                            placeholder="e.g. test-user"
                                            className={`${fieldClassName} pl-11`}
                                        />
                                    </div>
                                    <p className="text-xs leading-5 text-[var(--ob-muted-soft)] dark:text-stone-500">
                                        3–30 characters. Letters, numbers,
                                        hyphens and underscores are welcome.
                                    </p>
                                    <InputError message={errors.username} />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="name">
                                        Display name{' '}
                                        <span className="font-sans text-xs font-normal text-[var(--ob-muted-soft)]">
                                            (optional)
                                        </span>
                                    </Label>
                                    <div className="relative">
                                        <UserRound className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-[#8f8376]" />
                                        <Input
                                            id="name"
                                            name="name"
                                            autoComplete="name"
                                            maxLength={255}
                                            placeholder="How should we address you?"
                                            className={`${fieldClassName} pl-11`}
                                        />
                                    </div>
                                    <InputError message={errors.name} />
                                </div>

                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="mt-1 flex h-13 items-center justify-center gap-3 rounded-xl bg-[#a95624] px-6 font-serif font-semibold text-white transition hover:bg-[#8f451e] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#9a672d] disabled:cursor-wait disabled:opacity-60"
                                >
                                    {processing ? <Spinner /> : 'Start reading'}
                                    {!processing && (
                                        <ArrowRight className="size-4" />
                                    )}
                                </button>
                            </>
                        )}
                    </Form>
                </section>
            </main>
        </>
    );
}
