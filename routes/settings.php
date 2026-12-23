<?php

use App\Http\Controllers\DefaultTranslationController;
use App\Http\Controllers\HighlightLabelController;
use App\Http\Controllers\OnboardingController;
use App\Http\Controllers\OriginalLanguageToolsController;
use App\Http\Controllers\OsbFontsController;
use App\Http\Controllers\RedLetterWordsController;
use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\SecurityController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth'])->group(function () {
    Route::get('onboarding', [OnboardingController::class, 'show'])
        ->name('onboarding.show');
    Route::patch('onboarding', [OnboardingController::class, 'update'])
        ->name('onboarding.update');
    Route::patch('settings/onboarding/complete', [OnboardingController::class, 'skip'])
        ->name('onboarding.complete');
    Route::get('settings', fn () => redirect('/settings/profile'));

    Route::get('settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('settings/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::patch('settings/default-translation', DefaultTranslationController::class)
        ->name('translation.update');
    Route::patch('settings/highlight-labels', HighlightLabelController::class)
        ->name('highlight-labels.update');
    Route::patch('settings/red-letter-words', RedLetterWordsController::class)
        ->name('red-letter-words.update');
    Route::patch('settings/original-language-tools', OriginalLanguageToolsController::class)
        ->name('original-language-tools.update');
    Route::patch('settings/osb-fonts', OsbFontsController::class)
        ->name('osb-fonts.update');
});
Route::middleware(['auth', 'verified'])->group(function () {
    Route::delete('settings/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    Route::get('settings/security', [SecurityController::class, 'edit'])
        ->name('security.edit');

    Route::put('settings/password', [SecurityController::class, 'update'])
        ->middleware('throttle:6,1')
        ->name('user-password.update');

    Route::inertia('settings/appearance', 'settings/appearance')->name('appearance.edit');
});
