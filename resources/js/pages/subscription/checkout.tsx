import { Head, Link } from '@inertiajs/react';
import { LockKeyhole } from 'lucide-react';
import SignupStep, { signupFieldClass } from '@/components/auth/signup-step';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function Checkout({ continueUrl }: { continueUrl: string }) {
    return (
        <>
            <Head title="Plus checkout" />

            <SignupStep
                title="Payment details"
                description="Plus checkout is coming soon. You can start with Free today."
                plan="plus"
                otherPlanUrl={continueUrl}
                paymentStep
            >
                <fieldset
                    disabled
                    aria-label="Card payment preview"
                    className="grid gap-4"
                >
                    <div className="grid gap-2">
                        <Label
                            htmlFor="card-number"
                            className="text-[11px] font-semibold tracking-[0.2em] uppercase"
                        >
                            Card number
                        </Label>
                        <Input
                            id="card-number"
                            className={signupFieldClass}
                            placeholder="1234 1234 1234 1234"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <div className="grid gap-2">
                            <Label
                                htmlFor="card-expiry"
                                className="text-[11px] font-semibold tracking-[0.2em] uppercase"
                            >
                                Expiry date
                            </Label>
                            <Input
                                id="card-expiry"
                                className={signupFieldClass}
                                placeholder="MM / YY"
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label
                                htmlFor="card-cvc"
                                className="text-[11px] font-semibold tracking-[0.2em] uppercase"
                            >
                                Security code
                            </Label>
                            <Input
                                id="card-cvc"
                                className={signupFieldClass}
                                placeholder="CVC"
                            />
                        </div>
                    </div>
                    <button
                        type="button"
                        className="mt-1 flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-[var(--ob-soft)] px-4 font-serif text-base text-[var(--ob-muted)]"
                    >
                        <LockKeyhole aria-hidden="true" className="size-4" />
                        Subscribe to Plus
                    </button>
                </fieldset>

                <p className="mt-6 text-center text-sm">
                    <Link
                        href={continueUrl}
                        className="rounded-sm text-[var(--ob-muted)] underline underline-offset-4 hover:text-[var(--ob-ink)] focus-visible:outline-2 focus-visible:outline-offset-4"
                    >
                        Continue with Free
                    </Link>
                </p>
            </SignupStep>
        </>
    );
}
