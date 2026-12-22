<?php

namespace App\Filament\Forms;

use App\Support\Phone;
use Filament\Forms\Components\TextInput;

/** Fixed "+255" part and a box for the 9 digits. Saved as "+255 7XX XXX XXX". */
class PhoneInput
{
    public static function make(string $name = 'phone'): TextInput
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
            });
    }
}
