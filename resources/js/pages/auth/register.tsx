import { Form, Head } from '@inertiajs/react';
import {
    ArrowRight,
    Columns2,
    Highlighter,
    Languages,
    Mail,
} from 'lucide-react';
import { useState } from 'react';
import SignupStep, { signupFieldClass } from '@/components/auth/signup-step';
import SocialAuthButtons from '@/components/auth/social-auth-buttons';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { type AccountPlan } from '@/lib/subscription';
import { login, register } from '@/routes';
import { store } from '@/routes/register';

type Props = {
    passwordRules: string;
    plan: AccountPlan;
};

const benefits = [
    {
        icon: Highlighter,
        title: 'Study your way',
        description: 'Save bookmarks free. Add notes and highlights with Plus.',
    },
    {
        icon: Languages,
        title: 'Go deeper',
        description: 'Explore original-language tools with Plus.',
    },
    {
        icon: Columns2,
        title: 'Compare passages',
        description:
            'Read translations or related passages side by side with Plus.',
    },
];

function animatePlusSignup(transition: ViewTransition) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        transition.skipTransition();
        return;
    }

    const root = document.documentElement;
    root.setAttribute('data-plus-signup-transition', '');
    const clearTransition = () =>
        root.removeAttribute('data-plus-signup-transition');
    void transition.finished.then(clearTransition, clearTransition);
    void transition.updateCallbackDone.then(() => {
        if (!document.querySelector('[data-plus-payment]')) {
            transition.skipTransition();
        }
    }, clearTransition);
}

export default function Register({ passwordRules, plan }: Props) {
    const [showEmailForm, setShowEmailForm] = useState(false);
    const isPlus = plan === 'plus';

    return (
        <>
            <Head title="Create your account" />

            <SignupStep
                title="Create your account"
                description={
                    isPlus
                        ? 'Create your account first, then continue to payment setup.'
                        : 'Save bookmarks, keep your place, and read every available translation.'
                }
                plan={plan}
                otherPlanUrl={
                    register({ query: { plan: isPlus ? 'free' : 'plus' } }).url
                }
                alternateLabel="Already have an account?"
                alternateAction="Sign in"
                alternateHref={
                    isPlus
                        ? login({
                              query: { return_to: '/subscription/checkout' },
                          }).url
                        : login().url
                }
            >
                {!isPlus && !showEmailForm && (
                    <div className="grid gap-3">
                        <SocialAuthButtons />
                        <button
                            type="button"
                            onClick={() => setShowEmailForm(true)}
                            className="relative flex h-13 w-full items-center justify-center rounded-xl border border-[var(--ob-border-strong)] bg-[var(--ob-soft)] px-5 font-serif text-[15px] text-[var(--ob-ink)] transition hover:border-[#a99c8b] hover:bg-[var(--ob-panel)] focus-visible:ring-2 focus-visible:ring-[#9b6a28] focus-visible:ring-offset-2 focus-visible:outline-none"
                        >
                            <span className="absolute left-5 flex size-7 items-center justify-center">
                                <Mail aria-hidden="true" className="size-5" />
                            </span>
                            Sign up with email
                        </button>
                    </div>
                )}

                {(isPlus || showEmailForm) && (
                    <Form
                        action={isPlus ? '/subscription/checkout' : store.url()}
                        method="post"
                        errorBag={isPlus ? 'plusSignup' : undefined}
                        resetOnSuccess={['password', 'password_confirmation']}
                        options={
                            isPlus
                                ? {
                                      preserveScroll: true,
                                      viewTransition: animatePlusSignup,
                                  }
                                : undefined
                        }
                        disableWhileProcessing
                        className="grid gap-4"
                    >
                        {({ processing, errors }) => (
                            <>
                                <div className="grid gap-2">
                                    <Label
                                        htmlFor="email"
                                        className="text-[11px] font-semibold tracking-[0.2em] uppercase"
                                    >
                                        Email
                                    </Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        required
                                        autoFocus
                                        autoComplete="email"
                                        name="email"
                                        placeholder="you@example.com"
                                        className={signupFieldClass}
                                    />
                                    <InputError message={errors.email} />
                                </div>
                                <div className="grid gap-2 sm:grid-cols-2">
                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor="password"
                                            className="text-[11px] font-semibold tracking-[0.2em] uppercase"
                                        >
                                            Password
                                        </Label>
                                        <PasswordInput
                                            id="password"
                                            required
                                            minLength={15}
                                            maxLength={128}
                                            autoComplete="new-password"
                                            name="password"
                                            placeholder="Password"
                                            aria-describedby="signup-password-help"
                                            passwordrules={passwordRules}
                                            className={signupFieldClass}
                                        />
                                        <InputError message={errors.password} />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor="password_confirmation"
                                            className="text-[11px] font-semibold tracking-[0.2em] uppercase"
                                        >
                                            Confirm
                                        </Label>
                                        <PasswordInput
                                            id="password_confirmation"
                                            required
                                            minLength={15}
                                            maxLength={128}
                                            autoComplete="new-password"
                                            name="password_confirmation"
                                            placeholder="Repeat password"
                                            aria-describedby="signup-password-help"
                                            passwordrules={passwordRules}
                                            className={signupFieldClass}
                                        />
                                        <InputError
                                            message={
                                                errors.password_confirmation
                                            }
                                        />
                                    </div>
                                </div>
                                <p
                                    id="signup-password-help"
                                    className="-mt-1 font-serif text-xs leading-5 text-[var(--ob-muted-soft)]"
                                >
                                    Use at least 15 characters. A memorable
                                    passphrase is safer and easier to use than a
                                    short, complicated password.
                                </p>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    data-test="register-user-button"
                                    className="mt-1 flex h-13 w-full items-center justify-center gap-3 rounded-xl bg-[#1d1e1a] px-6 font-serif text-base text-[#fffaf1] transition hover:bg-black focus-visible:ring-2 focus-visible:ring-[#9b6a28] focus-visible:ring-offset-3 focus-visible:outline-none disabled:cursor-wait disabled:opacity-65"
                                >
                                    {processing ? (
                                        <Spinner />
                                    ) : isPlus ? (
                                        'Continue to payment'
                                    ) : (
                                        'Create account'
                                    )}
                                    {!processing && (
                                        <ArrowRight
                                            aria-hidden="true"
                                            className="size-4"
                                        />
                                    )}
                                </button>
                                {!isPlus && (
                                    <button
                                        type="button"
                                        onClick={() => setShowEmailForm(false)}
                                        className="mx-auto rounded-sm text-sm text-[var(--ob-muted)] underline decoration-[#9d968b] underline-offset-4 hover:text-black focus-visible:ring-2 focus-visible:ring-[#9b6a28] focus-visible:outline-none"
                                    >
                                        Back to all sign-up options
                                    </button>
                                )}
                            </>
                        )}
                    </Form>
                )}

                {!isPlus && !showEmailForm && (
                    <>
                        <div className="my-7 flex items-center gap-4 text-[10px] font-semibold tracking-[0.22em] text-[var(--ob-muted-soft)] uppercase">
                            <span className="h-px flex-1 bg-[var(--ob-border)]" />
                            Benefits
                            <span className="h-px flex-1 bg-[var(--ob-border)]" />
                        </div>
                        <ul className="grid gap-5">
                            {benefits.map(
                                ({ icon: Icon, title, description }) => (
                                    <li
                                        key={title}
                                        className="flex items-center gap-4"
                                    >
                                        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[var(--ob-soft)] text-[#876c3d] dark:text-[#d5aa70]">
                                            <Icon
                                                aria-hidden="true"
                                                className="size-5 stroke-[1.5]"
                                            />
                                        </span>
                                        <div className="font-serif">
                                            <h2 className="text-[15px] font-semibold text-[var(--ob-ink)]">
                                                {title}
                                            </h2>
                                            <p className="mt-0.5 text-[13px] leading-5 text-[var(--ob-muted)]">
                                                {description}
                                            </p>
                                        </div>
                                    </li>
                                ),
                            )}
                        </ul>
                    </>
                )}

                <p className="mt-8 font-serif text-xs leading-5 text-[var(--ob-muted)]">
                    By creating an account you agree to our{' '}
                    <a
                        href="/terms"
                        className="underline underline-offset-4 hover:text-black dark:hover:text-white"
                    >
                        Terms of Service
                    </a>{' '}
                    and{' '}
                    <a
                        href="/privacy"
                        className="underline underline-offset-4 hover:text-black dark:hover:text-white"
                    >
                        Privacy Policy
                    </a>
                    .
                </p>
            </SignupStep>
        </>
    );
}
