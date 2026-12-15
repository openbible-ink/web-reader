import { Form, Head } from '@inertiajs/react';
import EditorialAuthShell from '@/components/auth/editorial-auth-shell';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { store } from '@/routes/password/confirm';

export default function ConfirmPassword() {
    return (
        <>
            <Head title="Confirm password" />

            <EditorialAuthShell
                artwork="/images/auth/login-landscape.webp"
                artworkAlt="A vintage mountain landscape reflected in a quiet lake"
                alternateLabel="Changed your mind?"
                alternateAction="Return to your dashboard"
                alternateHref="/dashboard"
            >
                <div className="my-auto">
                    <header className="mb-7">
                        <h1 className="font-serif text-[clamp(2.7rem,5vw,4rem)] leading-[0.98] font-black tracking-[-0.045em] text-[var(--ob-ink-strong)]">
                            Confirm your password
                        </h1>
                        <p className="mt-4 max-w-[390px] font-serif text-[17px] leading-7 text-[var(--ob-muted)]">
                            This is a sensitive part of your account. Enter your
                            password to continue securely.
                        </p>
                    </header>

                    <Form
                        {...store.form()}
                        resetOnSuccess={['password']}
                        className="space-y-6"
                    >
                        {({ processing, errors }) => (
                            <>
                                <div className="grid gap-2">
                                    <Label
                                        htmlFor="password"
                                        className="text-[11px] font-semibold tracking-[0.22em] text-[var(--ob-muted)] uppercase"
                                    >
                                        Password
                                    </Label>
                                    <PasswordInput
                                        id="password"
                                        name="password"
                                        placeholder="Your password"
                                        autoComplete="current-password"
                                        autoFocus
                                        className="h-12 rounded-xl border-[var(--ob-border-strong)] bg-[var(--ob-soft)] px-4 font-serif text-[15px] shadow-none placeholder:text-[#9b958c] focus-visible:border-[#95682d] focus-visible:ring-[#b37b32]/20"
                                    />
                                    <InputError message={errors.password} />
                                </div>

                                <Button
                                    className="w-full"
                                    variant="positive"
                                    disabled={processing}
                                    data-test="confirm-password-button"
                                >
                                    {processing && <Spinner />}
                                    Continue securely
                                </Button>
                            </>
                        )}
                    </Form>
                </div>
            </EditorialAuthShell>
        </>
    );
}
