<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Support\Phone;
use Illuminate\Console\Command;

/** Creates (or resets) the owner login on the server. The password is typed, never stored in files. */
class CreateOwner extends Command
{
    protected $signature = 'aw:owner';
    protected $description = 'Create the owner login (asks for name, phone, email and password)';

    public function handle(): int
    {
        $name = $this->ask('Owner full name');
        do {
            $phone = $this->ask('Owner phone (9 digits after +255, e.g. 712345678)');
            $ok = Phone::valid($phone);
            if (! $ok) {
                $this->error('That is not a valid Tanzanian mobile number.');
            }
        } while (! $ok);
        $email = $this->ask('Owner email (for password reset, optional)') ?: null;
        do {
            $pass = (string) $this->secret('Password (at least 8 characters, not shown)');
            $again = (string) $this->secret('Type the password again');
            $ok = strlen($pass) >= 8 && $pass === $again;
            if (! $ok) {
                $this->error('The passwords are too short or do not match. Try again.');
            }
        } while (! $ok);

        $phone = Phone::normalize($phone);
        $user = User::where('phone', $phone)->orWhere(fn ($q) => $email ? $q->where('email', $email) : $q->whereRaw('0=1'))->first() ?? new User();
        $user->fill(['name' => $name, 'phone' => $phone, 'email' => $email, 'role' => 'Owner', 'locale' => 'en']);
        $user->password = $pass;
        $user->is_owner = true;
        $user->active = true;
        $user->save();

        $this->info("Owner login ready. Open " . url('/admin') . ", press Forgot your PIN, and use {$phone} with this password.");

        return self::SUCCESS;
    }
}
