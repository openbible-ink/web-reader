import { Head, Link, usePage } from '@inertiajs/react';

export default function Welcome() {
    const { auth } = usePage().props;

    return (
        <>
            <Head title="Open Bible" />
            <main className="ob-theme relative grid min-h-screen place-items-center overflow-hidden bg-[var(--ob-page)] px-6 py-12 text-[var(--ob-ink)]">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_15%,rgba(184,92,38,0.16),transparent_34%),radial-gradient(circle_at_20%_85%,rgba(92,112,76,0.16),transparent_38%)]" />
                <section className="relative z-10 max-w-4xl text-center">
                    <img
                        src="/images/brand/open-bible-mark-dark-128.png"
                        alt=""
                        className="mx-auto size-16 object-contain"
                    />
                    <p className="mt-7 font-sans text-xs font-semibold tracking-[0.34em] text-[#7d6f60] uppercase">
                        Open Bible
                    </p>
                    <h1 className="mt-5 font-serif text-[clamp(4rem,12vw,9rem)] leading-[0.86] font-black tracking-[-0.065em]">
                        Read deeply.
                    </h1>
                    <div className="mt-10 flex flex-wrap justify-center gap-3">
                        <Link
                            href="/books"
                            className="rounded-full bg-[#25241f] px-7 py-3 font-serif text-base text-[#fffaf1] transition hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#9a672d]"
                        >
                            Explore the Bible
                        </Link>
                        <Link
                            href={auth.user ? '/dashboard' : '/login'}
                            className="rounded-full border border-[#cdbda9] bg-[var(--ob-panel)]/70 px-7 py-3 font-serif text-base transition hover:bg-[var(--ob-panel)] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#9a672d]"
                        >
                            {auth.user ? 'Your dashboard' : 'Sign in'}
                        </Link>
                    </div>
                </section>
            </main>
        </>
    );
}
