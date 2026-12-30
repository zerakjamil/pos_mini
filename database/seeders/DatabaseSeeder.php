<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // Only seed the initial default admin on a fresh empty database so changed emails/passwords are never overwritten.
        if (User::count() === 0) {
            User::create([
                'name' => 'Admin',
                'email' => 'admin@pos.local',
                'password' => Hash::make('admin123'),
                'role' => 'supervisor',
                'email_verified_at' => now(),
            ]);
        }
    }
}
