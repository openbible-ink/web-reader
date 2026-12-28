import { Link } from '@inertiajs/react';
import type { ComponentProps, ReactNode } from 'react';
import EditorialAuthShell from '@/components/auth/editorial-auth-shell';
import { plusPrice, type AccountPlan } from '@/lib/subscription';

type Props = Pick<
    ComponentProps<typeof EditorialAuthShell>,
    'alternateLabel' | 'alternateAction' | 'alternateHref'
> & {
    title: string;
    description: string;
    plan: AccountPlan;
    otherPlanUrl: string;
    paymentStep?: boolean;
    children: ReactNode;
};

export const signupFieldClass =
    'h-12 rounded-xl border-[var(--ob-border-strong)] bg-[var(--ob-soft)] px-4 font-serif text-[15px] text-[var(--ob-ink)] shadow-none placeholder:text-[#9b958c] focus-visible:border-[#95682d] focus-visible:ring-[#b37b32]/20';

export default function SignupStep({
    title,
    description,
    plan,
    otherPlanUrl,
    paymentStep,
    children,
    ...alternate
}: Props) {
    const isPlus = plan === 'plus';

    return (
        <EditorialAuthShell
            artwork="/images/auth/register-botanical.webp"
            artworkAlt="A vintage botanical study of olive branches"
            {...alternate}
        >
            <div
                className={isPlus ? undefined : 'my-auto'}
                data-plus-payment={paymentStep || undefined}
            >
                <header className="mb-8">
                    <div className={isPlus ? 'plus-signup-intro' : undefined}>
                        <h1 className="max-w-[420px] font-serif text-[clamp(2.75rem,5vw,4.15rem)] leading-[0.95] font-black tracking-[-0.05em] text-[var(--ob-ink-strong)]">
                            {title}
                        </h1>
                        <p className="mt-5 max-w-[420px] font-serif text-[17px] leading-7 text-[var(--ob-muted)]">
                            {description}
                        </p>
                    </div>
                    <div
                        className={`mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm ${isPlus ? 'border-[#c4875f] bg-[#f2ddcc] text-[#663416] dark:border-[#9f633d] dark:bg-[#493024] dark:text-[#ffd8bb]' : 'border-[var(--ob-border)] bg-[var(--ob-soft)]'}`}
                    >
                        <span className="font-bold">
                            {isPlus ? `Plus · ${plusPrice}/month` : 'Free plan'}
                        </span>
                        <Link
                            href={otherPlanUrl}
                            className="rounded-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4"
                        >
                            {isPlus ? 'Choose Free' : 'Choose Plus'}
                        </Link>
                    </div>
                </header>
                <div className={isPlus ? 'plus-signup-form' : undefined}>
                    {children}
                </div>
            </div>
        </EditorialAuthShell>
    );
}
