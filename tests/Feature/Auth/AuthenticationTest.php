<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\RateLimiter;
use Laravel\Fortify\Features;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_screen_can_be_rendered()
    {
        $response = $this->get(route('login'));

        $response->assertOk();
    }

    public function test_users_can_authenticate_using_the_login_screen()
    {
        $user = User::factory()->create();

        $response = $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $this->assertAuthenticated();
        $response->assertRedirect(route('books.index', absolute: false));
    }

    public function test_sign_in_returns_to_the_translation_detail_page(): void
    {
        $user = User::factory()->create();
        $returnTo = '/translation/bsb';

        $this->get(route('login', ['return_to' => $returnTo]))
            ->assertOk()
            ->assertSessionHas('url.intended', $returnTo);

        $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'password',
        ])->assertRedirect($returnTo);

        $this->assertFalse(session()->has('url.intended'));
    }

    public function test_onboarding_preserves_the_reader_return_destination(): void
    {
        $user = User::factory()->incompleteProfile()->create();
        $returnTo = '/read/JHN/1?translation=webp#verse-5';

        $this->get(route('login', ['return_to' => $returnTo]))->assertOk();

        $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'password',
        ])->assertRedirect(route('onboarding.show'));

        $this->patch(route('onboarding.complete'))->assertRedirect($returnTo);
    }

    public function test_sign_in_ignores_external_return_destinations(): void
    {
        foreach (['https://example.com/translation/bsb', '//example.com', '/translation/bsb?invalid=\\'] as $returnTo) {
            $this->get(route('login', ['return_to' => $returnTo]))
                ->assertOk()
                ->assertSessionMissing('url.intended');
        }
    }

    public function test_users_with_an_incomplete_profile_are_sent_to_onboarding(): void
    {
        $user = User::factory()->incompleteProfile()->create();

        $response = $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $response->assertRedirect(route('onboarding.show', absolute: false));
    }

    public function test_users_with_two_factor_enabled_are_redirected_to_two_factor_challenge()
    {
        $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

        Features::twoFactorAuthentication([
            'confirm' => true,
            'confirmPassword' => true,
        ]);

        $user = User::factory()->withTwoFactor()->create();

        $response = $this->post(route('login'), [
            'email' => $user->email,
            'password' => 'password',
        ]);

        $response->assertRedirect(route('two-factor.login'));
        $response->assertSessionHas('login.id', $user->id);
        $this->assertGuest();
    }

    public function test_users_can_not_authenticate_with_invalid_password()
    {
        $user = User::factory()->create();

        $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'wrong-password',
        ]);

        $this->assertGuest();
    }

    public function test_users_can_logout()
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->post(route('logout'));

        $response->assertRedirect(route('home'));

        $this->assertGuest();
    }

    public function test_users_are_rate_limited()
    {
        $user = User::factory()->create();

        RateLimiter::increment(md5('login'.implode('|', [$user->email, '127.0.0.1'])), amount: 5);

        $response = $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'wrong-password',
        ]);

        $response->assertTooManyRequests();
    }
}
