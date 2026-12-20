<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\StaffUserSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StaffAuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_staff_can_login_with_valid_credentials(): void
    {
        $this->seed(StaffUserSeeder::class);

        $this->postJson('/api/staff/login', [
            'email' => 'staff@example.com',
            'password' => 'password',
        ])
            ->assertOk()
            ->assertJsonStructure([
                'token',
                'user' => ['id', 'name', 'email'],
            ]);
    }

    public function test_login_fails_with_same_401_for_wrong_password_or_unknown_email(): void
    {
        $this->seed(StaffUserSeeder::class);

        $wrongPassword = $this->postJson('/api/staff/login', [
            'email' => 'staff@example.com',
            'password' => 'wrong-password',
        ])->assertUnauthorized();

        $unknownEmail = $this->postJson('/api/staff/login', [
            'email' => 'nobody@example.com',
            'password' => 'password',
        ])->assertUnauthorized();

        $this->assertSame($wrongPassword->json('message'), $unknownEmail->json('message'));
    }

    public function test_login_validation_rejects_missing_fields(): void
    {
        $this->postJson('/api/staff/login', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'password']);
    }

    public function test_logout_revokes_token(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('staff')->plainTextToken;

        $this->withToken($token)
            ->postJson('/api/staff/logout')
            ->assertOk()
            ->assertJsonPath('message', 'Logged out.');

        $this->app['auth']->forgetGuards();

        $this->withToken($token)
            ->getJson('/api/staff/tickets')
            ->assertUnauthorized();
    }

    public function test_staff_endpoints_require_authentication_with_json_401(): void
    {
        $missingUuid = '00000000-0000-0000-0000-000000000000';

        $this->postJson('/api/staff/register', [
            'name' => 'New Staff',
            'email' => 'new@example.com',
            'password' => 'password123',
        ])->assertUnauthorized();
        $this->getJson('/api/staff/tickets')->assertUnauthorized();
        $this->postJson('/api/staff/tickets/call-next')->assertUnauthorized();
        $this->postJson("/api/staff/tickets/{$missingUuid}/complete")->assertUnauthorized();
        $this->postJson("/api/staff/tickets/{$missingUuid}/skip")->assertUnauthorized();
    }

    public function test_authenticated_staff_can_register_new_staff_and_validates_input(): void
    {
        $staff = User::factory()->create(['email' => 'staff@example.com']);
        $token = $staff->createToken('staff')->plainTextToken;

        $this->withToken($token)
            ->postJson('/api/staff/register', [
                'name' => '  Second Staff  ',
                'email' => '  STAFF2@EXAMPLE.COM ',
                'password' => 'password123',
            ])
            ->assertCreated()
            ->assertJsonPath('user.name', 'Second Staff')
            ->assertJsonPath('user.email', 'staff2@example.com');

        // Duplicate email rejected with 422
        $this->withToken($token)
            ->postJson('/api/staff/register', [
                'name' => 'Dup',
                'email' => 'staff2@example.com',
                'password' => 'password123',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email']);

        // Short password rejected with 422
        $this->withToken($token)
            ->postJson('/api/staff/register', [
                'name' => 'Weak',
                'email' => 'weak@example.com',
                'password' => 'short',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['password']);

        // Newly registered staff can log in
        $this->postJson('/api/staff/login', [
            'email' => 'staff2@example.com',
            'password' => 'password123',
        ])
            ->assertOk()
            ->assertJsonStructure(['token', 'user' => ['id', 'name', 'email']]);
    }
}
