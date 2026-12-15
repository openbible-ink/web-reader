<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\PasswordUpdateRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class SecurityController extends Controller
{
    /**
     * Show the user's security settings page.
     */
    public function edit(Request $request): Response
    {
        $passwordConfirmed = $request->session()->has('auth.password_confirmed_at')
            && $request->session()->get('auth.password_confirmed_at') > (time() - config('auth.password_timeout', 10800));

        if (! $passwordConfirmed) {
            $request->session()->put('url.intended', route('security.edit'));
        }

        return Inertia::render('settings/security', [
            'passwordConfirmed' => $passwordConfirmed,
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]);
    }

    /**
     * Update the user's password.
     */
    public function update(PasswordUpdateRequest $request): RedirectResponse
    {
        $request->user()->update([
            'password' => $request->password,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Password updated.')]);

        return back();
    }
}
