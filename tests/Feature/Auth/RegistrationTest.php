<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Features;
use Tests\TestCase;

class RegistrationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->skipUnlessFortifyHas(Features::registration());
    }

    public function test_registration_screen_can_be_rendered()
    {
        $response = $this->get(route('register'));

        $response->assertOk();
    }

    public function test_new_users_can_register()
    {
        $response = $this->post(route('register.store'), [
            'email' => 'test@example.com',
            'password' => 'a memorable passphrase',
            'password_confirmation' => 'a memorable passphrase',
        ]);

        $this->assertAuthenticated();
        $response->assertRedirect(route('onboarding.show', absolute: false));

        $user = User::query()->where('email', 'test@example.com')->firstOrFail();
        $this->assertMatchesRegularExpression('/^reader_[a-z0-9]{12}$/', $user->username);
        $this->assertSame($user->username, $user->name);
        $this->assertNull($user->profile_completed_at);
    }

    public function test_plus_checkout_can_be_revisited_without_creating_an_account(): void
    {
        $registrationUrl = route('register', ['plan' => 'plus']);
        $checkoutUrl = route('subscription.checkout');
        $credentials = [
            'email' => 'plus@example.com',
            'password' => 'a memorable passphrase',
            'password_confirmation' => 'a memorable passphrase',
        ];

        $this->get($checkoutUrl)->assertRedirect($registrationUrl);

        for ($attempt = 0; $attempt < 2; $attempt++) {
            $this->get($registrationUrl)
                ->assertInertia(fn (Assert $page) => $page->component('auth/register')->where('plan', 'plus'));

            $this->post(route('subscription.checkout.start'), $credentials)
                ->assertRedirect($checkoutUrl);

            $this->get($checkoutUrl)
                ->assertInertia(fn (Assert $page) => $page->component('subscription/checkout')
                    ->where('continueUrl', route('register', ['plan' => 'free'], absolute: false)));

            $this->assertGuest();
            $this->assertDatabaseMissing('users', ['email' => $credentials['email']]);
        }

        $this->post(route('register.store'), $credentials)
            ->assertRedirect(route('onboarding.show'));

        $this->assertAuthenticated();
    }

    public function test_plus_checkout_validates_credentials_before_showing_the_preview(): void
    {
        $registrationUrl = route('register', ['plan' => 'plus']);

        $this->from($registrationUrl)->post(route('subscription.checkout.start'), [
            'email' => 'invalid',
            'password' => 'too short',
        ])->assertRedirect($registrationUrl)
            ->assertSessionHasErrorsIn('plusSignup', ['email', 'password'])
            ->assertSessionMissing('plus_checkout_preview')
            ->assertSessionMissing('_old_input.password');
    }

    public function test_registration_rejects_short_passwords(): void
    {
        $response = $this->post(route('register.store'), [
            'email' => 'another@example.com',
            'password' => 'too short',
            'password_confirmation' => 'too short',
        ]);

        $response->assertSessionHasErrors('password');
        $this->assertGuest();
    }
}
