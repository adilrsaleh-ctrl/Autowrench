<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/**
 * Server storage for the AutoWrench app screens.
 * Every record is kept as JSON in aw_docs. PINs are never stored or sent as plain digits:
 * they are kept as a keyed hash in "pinHash" and taken out of every record that leaves the server.
 */
class AwStore
{
    public const COLS = ['settings', 'staff', 'customers', 'services', 'parts', 'bookings', 'jobs', 'invoices', 'purchases', 'suppliers', 'notes', 'money', 'fundis', 'commissions', 'ledger', 'payouts', 'shifts', 'returns', 'quotes', 'specials', 'lost', 'holds', 'reserves', 'audit', 'messages', 'links', 'expenses', 'petty', 'assets', 'payroll', 'loans'];

    /** collections only an owner may change */
    public const OWNER_ONLY = ['settings', 'staff'];

    public static function now(): int
    {
        return (int) floor(microtime(true) * 1000);
    }

    public static function validCol(string $c): bool
    {
        return (bool) preg_match('/^[a-z][a-z0-9_]{1,31}$/', $c);
    }

    public static function validId(string $id): bool
    {
        return (bool) preg_match('/^[A-Za-z0-9_\-.:]{1,80}$/', $id);
    }

    public static function pinHash(string $kind, string $pin): string
    {
        return hash_hmac('sha256', $kind . ':' . $pin, (string) config('app.key'));
    }

    public static function get(string $c, string $id): ?array
    {
        $r = DB::table('aw_docs')->where('col', $c)->where('id', $id)->where('deleted', false)->first();
        return $r ? self::decode($r) : null;
    }

    /** @return array<string,array> */
    public static function all(string $c): array
    {
        $out = [];
        foreach (DB::table('aw_docs')->where('col', $c)->where('deleted', false)->get() as $r) {
            $out[$r->id] = self::decode($r);
        }
        return $out;
    }

    public static function decode($row): array
    {
        $d = json_decode($row->data, true) ?: [];
        $d['id'] = $row->id;
        return $d;
    }

    public static function save(string $c, array $doc): array
    {
        $id = (string) $doc['id'];
        unset($doc['id']);
        $ms = self::now();
        DB::table('aw_docs')->upsert(
            [['col' => $c, 'id' => $id, 'data' => json_encode($doc, JSON_UNESCAPED_UNICODE), 'updated_ms' => $ms, 'deleted' => false]],
            ['col', 'id'], ['data', 'updated_ms', 'deleted']
        );
        $doc['id'] = $id;
        if ($c === 'parts') {
            PartFits::sync($id, $doc);
        }
        return $doc;
    }

    public static function delete(string $c, string $id): void
    {
        DB::table('aw_docs')->where('col', $c)->where('id', $id)->update(['deleted' => true, 'data' => '{}', 'updated_ms' => self::now()]);
        if ($c === 'parts') {
            PartFits::sync($id);
        }
    }

    /** Take secrets out of a record before it leaves the server. */
    public static function clean(string $c, array $d): array
    {
        $had = !empty($d['pinHash']);
        unset($d['pinHash'], $d['pin'], $d['ownerPinHash'], $d['ownerPin']);
        if ($c === 'staff' || $c === 'fundis') {
            $d['pin'] = '';
            $d['hasPin'] = $had;
        }
        if ($c === 'settings') {
            $d['ownerPin'] = '';
        }
        return $d;
    }

    /**
     * Everything a signed-in staff member's screens need.
     * @return array<string,array>
     */
    public static function staffSnapshot(): array
    {
        $out = [];
        foreach (DB::table('aw_docs')->where('deleted', false)->get() as $r) {
            $out[$r->col][$r->id] = self::clean($r->col, self::decode($r));
        }
        return $out;
    }

    /**
     * What one signed-in staff member may receive. Owners get everything. Others do not get salaries, loans,
     * the audit log, suppliers and purchases, cost prices, or other staff members' settings unless their permissions allow it.
     * Returns null when the record is not for them.
     */
    public static function forStaff(string $c, array $d, ?array $me): ?array
    {
        if (!$me || !empty($me['owner'])) {
            return $d;
        }
        $perms = $me['perms'] ?? [];
        $has = fn (string ...$p) => (bool) array_intersect($p, $perms);
        switch ($c) {
            case 'payroll':
            case 'loans':
                return $has('money') ? $d : null;
            case 'audit':
                return $has('staff', 'settings') ? $d : null;
            case 'suppliers':
            case 'purchases':
                return $has('purchases', 'purchases_approve', 'suppliers', 'stock_cost', 'stock_edit') ? $d : null;
            case 'parts':
                if (!$has('stock_cost')) {
                    unset($d['cost'], $d['costHistory'], $d['lastCost'], $d['avgCost']);
                }
                return $d;
            case 'staff':
                if ($has('staff') || ($d['id'] ?? '') === ($me['id'] ?? '')) {
                    return $d;
                }
                return array_intersect_key($d, array_flip(['id', 'name', 'role', 'active', 'hasPin']));
            case 'settings':
                if (!$has('money', 'staff', 'settings')) {
                    unset($d['workers']);
                }
                return $d;
        }
        return $d;
    }

    public static function staffSnapshotFor(?array $me): array
    {
        $out = [];
        foreach (self::staffSnapshot() as $c => $docs) {
            foreach ($docs as $id => $d) {
                if (($x = self::forStaff($c, $d, $me)) !== null) {
                    $out[$c][$id] = $x;
                }
            }
        }
        return $out;
    }

    /** Changes since a moment, for keeping open screens up to date. */
    public static function changesSince(int $since, ?array $me = null): array
    {
        $docs = [];
        $gone = [];
        foreach (DB::table('aw_docs')->where('updated_ms', '>', $since)->get() as $r) {
            if ($r->deleted) {
                $gone[] = [$r->col, $r->id];
            } else {
                $x = self::forStaff($r->col, self::clean($r->col, self::decode($r)), $me);
                if ($x !== null) {
                    $docs[] = [$r->col, $x];
                }
            }
        }
        return ['docs' => $docs, 'gone' => $gone];
    }

    /**
     * What anyone on the internet may see: business settings, services, parts without cost, supplier,
     * shelf or stock count, staff names for the sign-in screen, and booked time slots without names.
     */
    public static function publicSnapshot(): array
    {
        $out = ['settings' => [], 'services' => [], 'parts' => [], 'staff' => [], 'bookings' => [], 'jobs' => []];
        foreach (self::all('settings') as $id => $d) {
            $s = self::clean('settings', $d);
            $s['ownerPinSet'] = !empty($d['ownerPinHash']);
            unset($s['tin']);
            $out['settings'][$id] = $s;
        }
        $out['services'] = self::all('services');
        $held = self::reservedQty();
        foreach (self::all('parts') as $id => $p) {
            if (isset($p['qty'])) {
                $p['qty'] = max(0, (float) $p['qty'] - ($held[$id] ?? 0));
            }
            $out['parts'][$id] = self::publicPart($p);
        }
        foreach (self::all('staff') as $id => $s) {
            $out['staff'][$id] = ['id' => $id, 'name' => $s['name'] ?? '', 'role' => $s['role'] ?? '', 'active' => $s['active'] ?? true];
        }
        foreach (self::all('bookings') as $id => $b) {
            if (($b['date'] ?? '') < date('Y-m-d', time() - 86400)) {
                continue;
            }
            $out['bookings'][$id] = array_intersect_key($b, array_flip(['id', 'date', 'start', 'minutes', 'bay', 'tech', 'status']));
        }
        /* cars still in a bay, so online booking does not offer that bay today (no customer details) */
        foreach (self::all('jobs') as $id => $j) {
            if (empty($j['bay']) || in_array($j['status'] ?? '', ['Ready', 'Released', 'Cancelled'], true)) {
                continue;
            }
            $lines = array_map(fn ($l) => ['kind' => $l['kind'] ?? '', 'minutes' => $l['minutes'] ?? 0, 'approved' => $l['approved'] ?? true], array_values(array_filter($j['lines'] ?? [], fn ($l) => ($l['kind'] ?? '') === 'service')));
            $out['jobs'][$id] = ['id' => $id, 'bay' => $j['bay'], 'status' => $j['status'] ?? '', 'timer' => $j['timer'] ?? null, 'lines' => $lines, 'custId' => ''];
        }
        return $out;
    }

    /** A reservation still holds its part while it is 'Reserved' and its days are not over. */
    public static function reserveActive(array $x): bool
    {
        return ($x['status'] ?? '') === 'Reserved' && (int) ($x['until'] ?? 0) > self::now();
    }

    /** How many of each part are kept aside for customers who reserved online. */
    public static function reservedQty(): array
    {
        $m = [];
        foreach (self::all('reserves') as $x) {
            if (self::reserveActive($x)) {
                $m[$x['partId'] ?? ''] = ($m[$x['partId'] ?? ''] ?? 0) + max(1, (int) ($x['qty'] ?? 1));
            }
        }
        return $m;
    }

    public static function publicPart(array $p): array
    {
        foreach (['cost', 'supplier', 'supplierId', 'bin', 'costHistory', 'lastCost', 'avgCost', 'source', 'alert', 'alertOn', 'notes'] as $k) {
            unset($p[$k]);
        }
        if (isset($p['qty'])) {
            $p['qty'] = ((float) $p['qty']) > 0 ? 1 : 0;
        }
        return $p;
    }

    /** One customer's own records for their portal. */
    public static function customerBundle(array $c): array
    {
        $id = $c['id'];
        $out = ['customers' => [$id => self::clean('customers', $c)], 'jobs' => [], 'invoices' => [], 'bookings' => [], 'links' => []];
        foreach (self::all('jobs') as $jid => $j) {
            if (($j['custId'] ?? '') === $id) {
                $out['jobs'][$jid] = self::customerJob($j);
            }
        }
        foreach (self::all('invoices') as $iid => $i) {
            if (($i['custId'] ?? '') === $id) {
                $out['invoices'][$iid] = self::customerInvoice($i);
            }
        }
        foreach (self::all('bookings') as $bid => $b) {
            if (($b['custId'] ?? '') === $id) {
                $out['bookings'][$bid] = $b;
            }
        }
        foreach (self::all('links') as $lid => $l) {
            if (($l['custId'] ?? '') === $id) {
                $out['links'][$lid] = $l;
            }
        }
        $out['reserves'] = [];
        foreach (self::all('reserves') as $rid => $x) {
            if (($x['custId'] ?? '') === $id) {
                $out['reserves'][$rid] = $x;
            }
        }
        return $out;
    }

    public static function customerJob(array $j): array
    {
        unset($j['cost'], $j['timer'], $j['history'], $j['internal']);
        if (isset($j['lines']) && is_array($j['lines'])) {
            $j['lines'] = array_map(function ($l) {
                unset($l['cost'], $l['shopPrice']);
                return $l;
            }, $j['lines']);
        }
        return $j;
    }

    public static function customerInvoice(array $i): array
    {
        unset($i['cost'], $i['fundiId'], $i['attrib'], $i['by']);
        if (isset($i['lines']) && is_array($i['lines'])) {
            $i['lines'] = array_map(function ($l) {
                unset($l['cost'], $l['shopPrice']);
                return $l;
            }, $i['lines']);
        }
        return $i;
    }

    /** A fundi's own records for the fundi page. */
    public static function fundiBundle(array $f): array
    {
        $id = $f['id'];
        $out = ['fundis' => [$id => self::clean('fundis', $f)], 'ledger' => [], 'commissions' => [], 'payouts' => [], 'invoices' => []];
        foreach (['ledger', 'commissions', 'payouts'] as $c) {
            foreach (self::all($c) as $xid => $x) {
                if (($x['fundiId'] ?? '') === $id) {
                    $out[$c][$xid] = $x;
                }
            }
        }
        foreach (self::all('invoices') as $iid => $i) {
            if (($i['fundiId'] ?? '') === $id) {
                $out['invoices'][$iid] = self::customerInvoice($i) + ['fundiId' => $id, 'attrib' => $i['attrib'] ?? ''];
            }
        }
        return $out;
    }

    public static function slug(string $s): string
    {
        return preg_replace('/[^A-Z0-9]/', '', strtoupper($s));
    }

    public static function phoneKey(string $s): string
    {
        $d = preg_replace('/\D/', '', $s);
        return substr($d, -9);
    }

    public static function uid(string $p): string
    {
        return $p . base_convert((string) self::now(), 10, 36) . bin2hex(random_bytes(3));
    }
}
