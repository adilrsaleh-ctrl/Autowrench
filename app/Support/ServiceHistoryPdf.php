<?php

namespace App\Support;

use App\Services\ServiceHistory;
use Barryvdh\DomPDF\Facade\Pdf;

/** A4 portrait service history for one vehicle. Every number comes from ServiceHistory. */
final class ServiceHistoryPdf
{
    public static function filename(ServiceHistory $h): string
    {
        $plate = trim(preg_replace('/[^A-Za-z0-9]+/', '-', strtoupper($h->vehicle->plate)), '-');

        return 'service-history-' . $plate . '-' . now()->format('Y-m-d') . '.pdf';
    }

    public static function html(ServiceHistory $h, bool $hidePhones = false): string
    {
        return view('pdf.service-history', ['h' => $h, 'hidePhones' => $hidePhones])->render();
    }

    public static function make(ServiceHistory $h, bool $hidePhones = false)
    {
        @mkdir(storage_path('fonts'), 0775, true);

        $pdf = Pdf::setOption([
            'isFontSubsettingEnabled' => true,
            'isRemoteEnabled' => false,
            'isPhpEnabled' => false,
            'fontDir' => storage_path('fonts'),
            'fontCache' => storage_path('fonts'),
            'chroot' => base_path(),
            'defaultFont' => 'Barlow',
        ])->loadHTML(self::html($h, $hidePhones))->setPaper('a4', 'portrait');

        $pdf->render();
        $dom = $pdf->getDomPDF();
        $canvas = $dom->getCanvas();
        $font = $dom->getFontMetrics()->getFont('Barlow', 'normal');
        $label = __('Page :page of :pages', ['page' => '{PAGE_NUM}', 'pages' => '{PAGE_COUNT}']);
        $canvas->page_text($canvas->get_width() - 120, $canvas->get_height() - 28, $label, $font, 8, [0.36, 0.34, 0.34]);

        return $pdf;
    }

    public static function download(ServiceHistory $h, bool $hidePhones = false)
    {
        $out = self::make($h, $hidePhones)->output();

        return response($out, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="' . self::filename($h) . '"',
            'Cache-Control' => 'private, no-store',
        ]);
    }
}
