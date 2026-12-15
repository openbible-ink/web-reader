<?php

namespace App\Http\Responses;

use Illuminate\Http\JsonResponse;
use Laravel\Fortify\Contracts\LoginResponse;
use Laravel\Fortify\Contracts\TwoFactorLoginResponse;

class AuthenticatedLoginResponse implements LoginResponse, TwoFactorLoginResponse
{
    public function toResponse($request)
    {
        if ($request->wantsJson()) {
            return $request->session()->has('login.id')
                ? new JsonResponse('', 204)
                : response()->json(['two_factor' => false]);
        }

        if ($request->user()->profile_completed_at === null) {
            return redirect()->route('onboarding.show');
        }

        return redirect()->intended(route('books.index'));
    }
}
