import { plusPrice } from '@/lib/subscription';
import { dashboard, login, register } from '@/routes';
import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight, Check } from 'lucide-react';

const description =
    'Read across Bible translations, search Scripture, and save bookmarks with a free account. Open Bible Plus adds notes, highlights, and study tools.';

const plans = [
    {
        id: 'free',
        name: 'Free',
        price: '£0',
        description: 'For reading and finding your place again.',
        features: [
            'Read every available translation',
            'Search by passage, word, or phrase',
            'Save bookmarks',
            'Keep your reading history and preferences',
        ],
    },
    {
        id: 'plus',
        name: 'Plus',
        price: plusPrice,
        description: 'Everything in Free, with tools for deeper study.',
        features: [
            'Create and edit notes and highlights',
            'Compare translations or passages side by side',
            'Use original-language word study and Strong’s search',
            'Explore search distribution charts',
        ],
    },
] as const;

export default function Welcome() {
    const { auth } = usePage().props;

    return (
        <div className="ob-theme min-h-svh bg-[var(--ob-page)] text-[var(--ob-ink)]">
            <Head title="Read Deeply">
                <meta
                    head-key="description"
                    name="description"
                    content={description}
                />
                <meta
                    head-key="og:title"
                    property="og:title"
                    content="Read Deeply · Open Bible"
                />
                <meta
                    head-key="og:description"
                    property="og:description"
                    content={description}
                />
            </Head>

            <header className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-5 sm:px-10 lg:px-14">
                <Link
                    href="/"
                    className="inline-flex items-center gap-3 rounded-sm font-serif text-xl font-bold focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                    <img
                        src="/images/brand/open-bible-mark-dark-128.png"
                        alt=""
                        width="36"
                        height="36"
                        className="dark:invert"
                    />
                    Open Bible
                </Link>
                <nav
                    aria-label="Main navigation"
                    className="flex items-center gap-6 text-sm font-semibold"
                >
                    <a
                        href="#plans"
                        className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
                    >
                        Plans
                    </a>
                    <Link
                        href={auth.user ? dashboard() : login()}
                        className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
                    >
                        {auth.user ? 'Dashboard' : 'Sign in'}
                    </Link>
                </nav>
            </header>

            <main>
                <section
                    aria-labelledby="welcome-title"
                    className="mx-auto grid max-w-7xl items-center gap-10 px-6 pt-10 pb-14 sm:px-10 sm:pt-16 sm:pb-20 lg:grid-cols-[1fr_0.9fr] lg:gap-16 lg:px-14"
                >
                    <div>
                        <h1
                            id="welcome-title"
                            className="max-w-2xl font-serif text-[clamp(3.25rem,7vw,6.5rem)] leading-[0.96] font-black tracking-[-0.055em]"
                        >
                            Read Deeply
                        </h1>
                        <p className="mt-6 max-w-md text-base leading-relaxed text-[var(--ob-muted)] sm:text-lg">
                            Find a passage, read it in your preferred
                            translation, and bookmark it for later. With Plus,
                            you can take notes, highlight the text, and compare
                            passages side by side.
                        </p>
                        <Link
                            href={
                                auth.user
                                    ? '/books'
                                    : register({ query: { plan: 'free' } })
                            }
                            className="mt-7 inline-flex min-h-12 items-center gap-3 rounded-full bg-[#91461f] px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-[#783917] focus-visible:outline-2 focus-visible:outline-offset-4 dark:bg-[#efac7d] dark:text-[#26170e] dark:hover:bg-[#f6bd96]"
                        >
                            {auth.user
                                ? 'Browse books'
                                : 'Create a free account'}
                            <ArrowRight
                                aria-hidden="true"
                                className="size-4 shrink-0"
                            />
                        </Link>
                        {!auth.user && (
                            <p className="mt-3 text-sm text-[var(--ob-muted)]">
                                No payment details required.
                            </p>
                        )}
                    </div>

                    <div className="relative isolate flex min-h-80 flex-col justify-end overflow-hidden rounded-[2rem] border border-[var(--ob-border)] bg-[#ded1b2] px-4 pt-14 pb-4 sm:min-h-[26rem] sm:px-7 sm:pb-7 dark:bg-[#39382d]">
                        <img
                            src="/images/auth/register-botanical.webp"
                            alt=""
                            className="absolute inset-0 -z-10 size-full object-cover object-center dark:brightness-65"
                        />
                        <figure className="rounded-[1.35rem] bg-[var(--ob-panel)] p-6 shadow-lg sm:p-8">
                            <figcaption className="text-sm font-semibold text-[var(--ob-muted)]">
                                John 1:1 · World English Bible
                            </figcaption>
                            <blockquote className="mt-4 border-s-[3px] border-[#b66b36] ps-4 font-serif text-xl leading-relaxed sm:text-2xl dark:border-[#e3a06f]">
                                <p>
                                    In the beginning was the Word, and the Word
                                    was with God, and the Word was God.
                                </p>
                            </blockquote>
                        </figure>
                    </div>
                </section>

                <section
                    id="plans"
                    aria-labelledby="plans-title"
                    className="scroll-mt-6 border-y border-[var(--ob-border)] bg-[var(--ob-soft)]"
                >
                    <div className="mx-auto max-w-6xl px-6 py-12 sm:px-10 sm:py-16 lg:px-14">
                        <h2
                            id="plans-title"
                            className="font-serif text-4xl font-black tracking-tight sm:text-5xl"
                        >
                            Free and Plus
                        </h2>
                        <div className="mt-7 grid gap-4 md:grid-cols-2">
                            {plans.map((plan) => (
                                <section
                                    key={plan.name}
                                    className={`flex flex-col rounded-[1.5rem] border bg-[var(--ob-panel)] p-6 sm:p-8 ${plan.name === 'Plus' ? 'border-[#b66b36] dark:border-[#e3a06f]' : 'border-[var(--ob-border-strong)]'}`}
                                >
                                    <h3 className="text-sm font-bold">
                                        {plan.name}
                                    </h3>
                                    <p className="mt-3 flex items-baseline gap-2">
                                        <span className="font-serif text-5xl font-bold tracking-tight">
                                            {plan.price}
                                        </span>
                                        <span className="text-sm text-[var(--ob-muted)]">
                                            / month
                                        </span>
                                    </p>
                                    <p className="mt-3 leading-relaxed text-[var(--ob-muted)]">
                                        {plan.description}
                                    </p>
                                    <ul className="mt-6 space-y-3 border-t border-[var(--ob-border)] pt-5">
                                        {plan.features.map((feature) => (
                                            <li
                                                key={feature}
                                                className="flex items-start gap-3 text-sm leading-6 sm:text-base"
                                            >
                                                <Check
                                                    aria-hidden="true"
                                                    className="mt-1 size-4 shrink-0 text-[#91461f] dark:text-[#efac7d]"
                                                />
                                                {feature}
                                            </li>
                                        ))}
                                    </ul>
                                    <div className="mt-auto pt-7">
                                        <Link
                                            href={
                                                auth.user
                                                    ? plan.id === 'plus'
                                                        ? '/subscription/checkout'
                                                        : '/dashboard#subscription'
                                                    : register({
                                                          query: {
                                                              plan: plan.id,
                                                          },
                                                      })
                                            }
                                            aria-label={`Get started with ${plan.name}`}
                                            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--ob-border-strong)] px-5 text-sm font-bold transition-colors hover:bg-[var(--ob-soft)] focus-visible:outline-2 focus-visible:outline-offset-4"
                                        >
                                            Get started
                                            <ArrowRight
                                                aria-hidden="true"
                                                className="size-4"
                                            />
                                        </Link>
                                    </div>
                                </section>
                            ))}
                        </div>
                    </div>
                </section>

                <section className="mx-auto flex max-w-6xl flex-col items-start gap-5 px-6 py-12 sm:px-10 sm:py-16 md:flex-row md:items-center md:justify-between lg:px-14">
                    <div>
                        <h2 className="font-serif text-3xl font-bold tracking-tight sm:text-4xl">
                            Open translations
                        </h2>
                        <p className="mt-3 max-w-xl leading-relaxed text-[var(--ob-muted)]">
                            The library brings together public-domain and openly
                            licensed translations. Browse the editions to see
                            what’s available and where each text comes from.
                        </p>
                    </div>
                    <Link
                        href="/translations"
                        className="inline-flex shrink-0 items-center gap-2 rounded-sm text-sm font-bold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4"
                    >
                        Explore translations
                        <ArrowRight aria-hidden="true" className="size-4" />
                    </Link>
                </section>
            </main>
        </div>
    );
}
