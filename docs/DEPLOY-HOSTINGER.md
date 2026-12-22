# Putting AutoWrench on Hostinger (step 1)

This puts the app at **https://autowrench.co.tz/admin**. It takes about 20 minutes.
You need: the zip file `autowrench-step1.zip`, FileZilla (or hPanel File Manager), and SSH (Hostinger: hPanel > Advanced > SSH Access).

Passwords: type them only on the server (in `.env` and when the app asks). Never send them in chat or email.

## Before you start (one time)

1. **PHP version.** hPanel > Advanced > PHP Configuration: choose **PHP 8.3**. On the "PHP extensions" tab make sure these are ticked: `intl`, `zip`, `gd`, `fileinfo`, `pdo_mysql`, `mbstring`, `bcmath`.
2. **Domain.** autowrench.co.tz must be added to this hosting plan and point to it (hPanel > Websites).
3. **Database.** You already made `u623820394_autowrench_db` with user `u623820394_autowrench_usr`. Keep its password ready. If you pasted the password anywhere, change it first: hPanel > Databases > Management > Change password.
4. **Old test files.** If you uploaded the earlier database test package, delete `public_html/db-test.php` now.

## 1. Upload the zip

With FileZilla, connect with your Hostinger FTP details (hPanel > Files > FTP Accounts).
Open the folder `domains/autowrench.co.tz/` (the folder that holds `public_html`) and upload `autowrench-step1.zip` there.

## 2. Unzip and set up (SSH)

Open SSH (on Windows: PowerShell, then the `ssh ...` command shown in hPanel > SSH Access). Then type these lines one by one:

```bash
cd ~/domains/autowrench.co.tz
php -v                                  # must say PHP 8.3 or newer
unzip -q autowrench-step1.zip           # makes the folder "laravel"
cd laravel
cp .env.example .env
nano .env                               # see below
```

In `nano`, go to the line `DB_PASSWORD=` and type your database password after the `=`. Check `APP_URL=https://autowrench.co.tz`. Save with **Ctrl+O, Enter**, close with **Ctrl+X**.

Then:

```bash
php artisan key:generate --force        # makes the app's secret key
php artisan migrate --seed --force      # makes the tables and loads parts, cars and services
php artisan storage:link                # lets part photos show
php artisan aw:owner                    # makes YOUR login: name, phone, email, password
php artisan optimize
php artisan filament:optimize
chmod -R 775 storage bootstrap/cache
```

## 3. Point the website at the app

Still in SSH:

```bash
cd ~/domains/autowrench.co.tz
mv public_html public_html_old          # keeps the old folder, just in case
ln -s laravel/public public_html
```

## 4. Check it

Open **https://autowrench.co.tz/admin** on your phone and computer.

- [ ] The gold and black login page opens (if you see "not secure", turn on SSL: hPanel > Security > SSL).
- [ ] You can log in with your phone number and password.
- [ ] Inventory shows 367 part numbers, Car models shows 3,794, Services shows 75.
- [ ] Add a test customer with two cars, then delete it.
- [ ] Staff and logins: add a cashier. Log in as the cashier in another browser: no Staff, Settings, costs or report buttons.
- [ ] At the bottom of a list, PDF and Excel download.
- [ ] Settings: type your business name, TIN and VRN, and save.

When all is fine, delete `public_html_old` and `autowrench-step1.zip` in FileZilla.

## If something goes wrong

- **"500 Server Error"**: in SSH run `tail -n 30 ~/domains/autowrench.co.tz/laravel/storage/logs/laravel-*.log` and send me the lines (they have no passwords).
- **Database error**: the password in `.env` is wrong. Run `nano .env` again, fix it, then `php artisan optimize`.
- **Forgot your password**: run `php artisan aw:owner` again with the same phone number. It resets the password.

## Later updates (steps 2, 3 and 4)

Each new zip goes on top of the old one. Your `.env`, photos and data stay.

```bash
cd ~/domains/autowrench.co.tz
php laravel/artisan down
unzip -oq autowrench-stepN.zip
cd laravel && php artisan migrate --force && php artisan optimize && php artisan filament:optimize && php artisan up
```
