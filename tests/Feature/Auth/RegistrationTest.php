<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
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
