<?php

namespace App\Filament\Forms;

use App\Support\Phone;
use Filament\Forms\Components\TextInput;

/** Fixed "+255" part and a box for the 9 digits. Saved as "+255 7XX XXX XXX". */
class PhoneInput
{
    public static function make(string $name = 'phone', ?string $uniqueIn = null, ?string $takenMessage = null): TextInput
    {
        return TextInput::make($name)
            ->label(__('Phone number'))
            ->prefix('+255')
            ->mask('999 999 999')
            ->placeholder('7XX XXX XXX')
            ->tel()
            ->formatStateUsing(fn ($state) => $state ? trim(chunk_split(Phone::digits9($state), 3, ' ')) : null)
            ->dehydrateStateUsing(fn ($state) => $state ? Phone::normalize($state) : null)
            ->rule(fn () => function (string $attribute, $value, \Closure $fail) {
                if ($value && ! Phone::valid($value)) {
                    $fail(__('Type the 9 digits after +255, for example 754 123 456.'));
                }
            })
            ->rule(fn (?\Illuminate\Database\Eloquent\Model $record) => function (string $attribute, $value, \Closure $fail) use ($uniqueIn, $takenMessage, $name, $record) {
                // the same number written another way (0754..., +255 754...) counts as taken
                if ($uniqueIn && $value && \Illuminate\Support\Facades\DB::table($uniqueIn)->where($name, Phone::normalize($value))
                    ->when($record?->getKey(), fn ($q, $id) => $q->where('id', '!=', $id))->exists()) {
                    $fail($takenMessage ?? __('This phone number is already used.'));
                }
            });
    }
}
