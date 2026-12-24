<?php

namespace App\Http\Controllers;

use App\Models\Cashier;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules;
use Inertia\Inertia;

class CashierController extends Controller
{
    public function index()
    {
        $cashiers = Cashier::with('user')
            ->latest()
            ->get()
            ->map(function (Cashier $c) {
                $salesCount = $c->user ? $c->user->sales()->count() : 0;
                $salesTotal = $c->user ? (float) $c->user->sales()->sum('total_amount') : 0;

                return [
                    'id' => $c->id,
                    'name' => $c->name,
                    'email' => $c->email,
                    'phone' => $c->phone,
                    'status' => $c->status,
                    'user_id' => $c->user_id,
                    'sales_count' => $salesCount,
                    'sales_total' => round($salesTotal, 2),
                    'created_at' => $c->created_at,
                    'updated_at' => $c->updated_at,
                    'user' => $c->user ? [
                        'id' => $c->user->id,
                        'name' => $c->user->name,
                        'email' => $c->user->email,
                        'role' => $c->user->role,
                    ] : null,
                ];
            });

        return Inertia::render('Cashiers/Index', [
            'cashiers' => $cashiers,
        ]);
    }

    public function create()
    {
        return Inertia::render('Cashiers/Create');
    }

    public function store(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users,email',
            'phone' => 'nullable|string|max:30',
            'password' => ['required', 'confirmed', Rules\Password::min(4)],
        ]);

        DB::transaction(function () use ($request) {
            $user = User::create([
                'name' => $request->name,
                'email' => $request->email,
                'password' => Hash::make($request->password),
                'role' => 'cashier',
                'email_verified_at' => now(),
            ]);

            // Force email_verified_at in case it is not fillable
            $user->forceFill(['email_verified_at' => now()])->save();

            Cashier::create([
                'name' => $request->name,
                'email' => $request->email,
                'phone' => $request->phone,
                'status' => 'active',
                'user_id' => $user->id,
            ]);
        });

        return redirect()->route('cashiers-management.index')
            ->with('success', 'Cashier account created successfully.');
    }

    public function show($id)
    {
        $cashier = Cashier::with('user')->findOrFail($id);
        return Inertia::render('Cashiers/Show', [
            'cashier' => $cashier,
        ]);
    }

    public function edit($id)
    {
        $cashier = Cashier::with('user')->findOrFail($id);
        return Inertia::render('Cashiers/Edit', [
            'cashier' => $cashier,
        ]);
    }

    public function update(Request $request, $id)
    {
        $cashier = Cashier::with('user')->findOrFail($id);

        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users,email,' . $cashier->user_id,
            'phone' => 'nullable|string|max:30',
            'status' => 'required|in:active,inactive',
            'password' => ['nullable', 'confirmed', Rules\Password::min(4)],
        ]);

        DB::transaction(function () use ($request, $cashier) {
            $user = $cashier->user;
            if ($user) {
                $user->name = $request->name;
                $user->email = $request->email;
                if ($request->filled('password')) {
                    $user->password = Hash::make($request->password);
                }
                $user->save();
            }

            $cashier->update([
                'name' => $request->name,
                'email' => $request->email,
                'phone' => $request->phone,
                'status' => $request->status,
            ]);
        });

        return redirect()->route('cashiers-management.index')
            ->with('success', 'Cashier updated successfully.');
    }

    public function destroy($id)
    {
        $cashier = Cashier::with('user')->findOrFail($id);
        DB::transaction(function () use ($cashier) {
            $user = $cashier->user;
            $cashier->delete();
            if ($user && $user->role === 'cashier') {
                $user->delete();
            }
        });

        return redirect()->route('cashiers-management.index')
            ->with('success', 'Cashier deleted successfully.');
    }
}
