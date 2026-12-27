<?php

namespace App\Support;

/** Every permission the owner can give a staff login, in the order shown on the staff form. */
final class Perms
{
    public const GROUPS = [
        'General' => [
            'dashboard.view' => 'See the dashboard',
            'reports.export' => 'Download reports (Excel and PDF)',
        ],
        'Customers' => [
            'customers.view' => 'See customers and their cars',
            'customers.edit' => 'Add and change customers',
            'customers.delete' => 'Delete customers',
        ],
        'Parts' => [
            'parts.view' => 'See the parts catalogue',
            'parts.edit' => 'Add part numbers and match them with cars',
            'stock.view' => 'See stock quantities',
            'stock.edit' => 'Change stock and selling prices',
            'cost.view' => 'See cost prices and profit',
            'cars.edit' => 'Add car makes, models and variants',
            'suppliers.view' => 'See suppliers',
            'suppliers.edit' => 'Add and change suppliers',
        ],
        'Workshop' => [
            'services.view' => 'See services and labour prices',
            'services.edit' => 'Change services and labour prices',
            'jobs.view' => 'See job cards',
            'jobs.edit' => 'Open, change and close job cards',
        ],
        'Owner tools' => [
            'staff.manage' => 'Manage staff logins and permissions',
            'settings.manage' => 'Change business settings',
        ],
    ];

    public const ROLES = [
        'Manager' => ['dashboard.view', 'reports.export', 'customers.view', 'customers.edit', 'parts.view', 'parts.edit', 'stock.view', 'stock.edit', 'cost.view', 'cars.edit', 'suppliers.view', 'suppliers.edit', 'services.view', 'services.edit', 'jobs.view', 'jobs.edit'],
        'Cashier' => ['dashboard.view', 'customers.view', 'customers.edit', 'parts.view', 'stock.view', 'services.view', 'jobs.view'],
        'Storekeeper' => ['dashboard.view', 'parts.view', 'parts.edit', 'stock.view', 'stock.edit', 'cost.view', 'suppliers.view', 'suppliers.edit'],
        'Parts shop manager' => ['dashboard.view', 'customers.view', 'customers.edit', 'parts.view', 'parts.edit', 'stock.view', 'stock.edit', 'cost.view', 'suppliers.view', 'suppliers.edit'],
        'Technician' => ['dashboard.view', 'customers.view', 'parts.view', 'services.view', 'jobs.view', 'jobs.edit'],
    ];

    public static function all(): array
    {
        return array_merge(...array_map('array_keys', array_values(self::GROUPS)));
    }

    public static function label(string $perm): string
    {
        foreach (self::GROUPS as $items) {
            if (isset($items[$perm])) {
                return $items[$perm];
            }
        }

        return $perm;
    }
}
