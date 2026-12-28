<?php

namespace App\Http\Controllers;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class SubscriptionCheckoutController extends Controller
{
    use PasswordValidationRules, ProfileValidationRules;

    public function start(Request $request): RedirectResponse
    {
        if (config('fortify.lowercase_usernames') && is_string($request->input('email'))) {
            $request->merge(['email' => Str::lower($request->input('email'))]);
        }

        $request->validateWithBag('plusSignup', [
            'email' => $this->emailRules(),
            'password' => $this->passwordRules(),
        ]);

        $request->session()->put('plus_checkout_preview', true);

        return redirect()->route('subscription.checkout');
    }

    public function show(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        if ($user === null && ! $request->session()->get('plus_checkout_preview')) {
            return redirect()->route('register', ['plan' => 'plus']);
        }

        $continueUrl = match (true) {
            $user === null => route('register', ['plan' => 'free'], absolute: false),
            $user->profile_completed_at === null => route('onboarding.show', absolute: false),
            default => route('dashboard', absolute: false).'#subscription',
        };

        return Inertia::render('subscription/checkout', ['continueUrl' => $continueUrl]);
    }
}
