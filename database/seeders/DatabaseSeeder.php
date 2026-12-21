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
        User::firstOrCreate(
            ['email' => 'admin@pos.local'],
            [
                'name' => 'Admin',
                'password' => Hash::make('admin123'),
                'role' => 'supervisor',
                'email_verified_at' => now(),
            ]
        );
    }
}
