<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreSaleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $rules = [
            'payment_method' => ['required', 'string'],
            'payment_type' => ['required', Rule::in(['cash', 'partial', 'debt'])],
            'items' => ['required', 'array', 'min:1'],
            'items.*.id' => ['required'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.price' => ['required', 'numeric', 'min:0'],
            'items.*.subtotal' => ['required', 'numeric', 'min:0'],
            'total_amount' => ['required', 'numeric', 'min:0'],
            'due_date' => ['nullable', 'date'],
        ];

        $paymentType = $this->input('payment_type');
        if ($paymentType === 'cash') {
            $rules['amount_paid'] = ['required', 'numeric', 'min:0'];
            $rules['change'] = ['nullable', 'numeric', 'min:0'];
        } elseif ($paymentType === 'partial') {
            $rules['debtor_id'] = ['required', 'exists:debtors,id'];
            $rules['amount_paid'] = ['required', 'numeric', 'gt:0'];
            $rules['change'] = ['nullable', 'numeric', 'min:0'];
        } elseif ($paymentType === 'debt') {
            $rules['debtor_id'] = ['required', 'exists:debtors,id'];
            $rules['amount_paid'] = ['nullable', 'numeric', 'min:0'];
            $rules['change'] = ['nullable', 'numeric', 'min:0'];
        }

        return $rules;
    }

    public function messages(): array
    {
        return [
            'debtor_id.required' => 'A customer must be selected for debt or partial sales.',
            'debtor_id.exists' => 'The selected customer does not exist.',
            'payment_type.required' => 'Payment type is required.',
            'payment_type.in' => 'Payment type must be cash, partial, or debt.',
            'amount_paid.gt' => 'Partial payment must be greater than 0.',
        ];
    }

    protected function prepareForValidation(): void
    {
        if (!$this->has('payment_type') && $this->has('debtor_id')) {
            $this->merge(['payment_type' => 'debt']);
        } elseif (!$this->has('payment_type') && !$this->has('debtor_id')) {
            $this->merge(['payment_type' => 'cash']);
        }
    }
}
