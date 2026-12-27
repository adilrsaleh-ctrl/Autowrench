<?php

namespace App\Http\Controllers\Portal;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Services\ServiceHistory;
use App\Support\ServiceHistoryPdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/** Every page checks on the server that the signed-in customer owns the car (ServiceHistory::vehicleFor). */
class HistoryController extends Controller
{
    protected function customer(): Customer
    {
        return Auth::guard('customer')->user();
    }

    public function vehicles()
    {
        $c = $this->customer();
        $items = ServiceHistory::vehiclesFor($c)->map(fn ($v) => new ServiceHistory($c, $v));

        return view('portal.vehicles', ['customer' => $c, 'items' => $items]);
    }

    public function show(Request $request, string $vehicle)
    {
        $c = $this->customer();
        $v = ServiceHistory::vehicleFor($c, $vehicle);
        $all = ServiceHistory::vehiclesFor($c)->map(fn ($x) => new ServiceHistory($c, $x));

        return view('portal.history', [
            'customer' => $c,
            'h' => $all->first(fn ($h) => $h->vehicle->id === $v->id),
            'all' => $all,
            'type' => in_array($request->query('type'), \App\Models\JobCard::WORK_TYPES, true) ? $request->query('type') : null,
        ]);
    }

    public function pdf(Request $request, string $vehicle)
    {
        $c = $this->customer();
        $h = new ServiceHistory($c, ServiceHistory::vehicleFor($c, $vehicle));

        return ServiceHistoryPdf::download($h, $request->boolean('hide_phones'));
    }
}
