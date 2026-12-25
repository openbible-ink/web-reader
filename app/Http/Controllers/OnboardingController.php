<?php

namespace App\Http\Controllers;

use App\Concerns\ProfileValidationRules;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class OnboardingController extends Controller
{
    use ProfileValidationRules;

    public function show(Request $request): Response|RedirectResponse
    {
        if ($request->user()->profile_completed_at !== null) {
            return redirect()->route('books.index');
        }

        return Inertia::render('onboarding');
    }

    public function update(Request $request): RedirectResponse
    {
        $request->merge([
            'username' => Str::lower((string) $request->input('username')),
        ]);

        $validated = $request->validate([
            'username' => $this->usernameRules($request->user()->id),
            'name' => ['nullable', 'string', 'max:255'],
        ], [
            'username.regex' => 'Use letters, numbers, hyphens, or underscores. Start and end with a letter or number.',
        ]);

        $username = Str::lower($validated['username']);

        $request->user()->forceFill([
            'username' => $username,
            'name' => filled($validated['name'] ?? null) ? $validated['name'] : $username,
            'profile_completed_at' => now(),
        ])->save();

        return redirect()->intended(route('books.index'));
    }

    public function skip(Request $request): RedirectResponse
    {
        $request->user()->forceFill([
            'profile_completed_at' => now(),
        ])->save();

        return redirect()->intended(route('books.index'));
    }
}
