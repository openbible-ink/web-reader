<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class OnboardingTest extends TestCase
{
    use RefreshDatabase;

    public function test_incomplete_users_can_view_onboarding(): void
    {
        $user = User::factory()->incompleteProfile()->create();

        $this->actingAs($user)
            ->get(route('onboarding.show'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('onboarding'));
    }

    public function test_completed_users_do_not_return_to_onboarding(): void
    {
        $this->actingAs(User::factory()->create())
            ->get(route('onboarding.show'))
            ->assertRedirect(route('books.index'));
    }

    public function test_onboarding_accepts_hyphenated_usernames(): void
    {
        $user = User::factory()->incompleteProfile()->create();

        $this->actingAs($user)
            ->patch(route('onboarding.update'), [
                'username' => 'Test-User',
                'name' => 'Test Reader',
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('books.index'));

        $user->refresh();
        $this->assertSame('test-user', $user->username);
        $this->assertSame('Test Reader', $user->name);
        $this->assertNotNull($user->profile_completed_at);
    }
}
