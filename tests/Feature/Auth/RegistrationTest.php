<?php

namespace Tests\Feature\Auth;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RegistrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_legacy_register_redirects_to_login_chooser(): void
    {
        $response = $this->get('/Register');

        $response->assertRedirect(route('login'));
    }

    public function test_legacy_breeze_post_register_endpoint_is_disabled(): void
    {
        $response = $this->post('/Register', [
            'name' => 'Test User',
            'email' => 'test@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
        ]);

        $this->assertGuest();
        $response->assertStatus(405);
    }
}
