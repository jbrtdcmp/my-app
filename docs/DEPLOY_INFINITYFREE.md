# Deploying PASAKJA on InfinityFree (soft launch)

This puts PASAKJA online for free so the IT experts, the 10 passenger respondents and the 10 driver respondents can use it from their phones. The fares start as samples, and the app labels them "Sample fare" until an admin saves each town's official fare (see "After the LGU visits").

You need: the `deploy` folder from the project (made by the developer: `PASAKJA-upload.zip`, `install.sql`, this guide), a computer with a browser, and about 30–45 minutes.

## 1. Create the hosting account

1. Go to infinityfree.com and sign up with your own email; choose your own password.
2. In the Client Area, click **Create Account**.
3. Choose a free subdomain, for example `pasakja.infinityfreeapp.com` (if it's taken, try another short name), and finish the steps.
4. Wait until the account shows **Active** (usually a few minutes).

Write down the site address; it is the link you will give the respondents.

## 2. Turn on HTTPS (required)

Phones only share their location with sites that use HTTPS, so booking and driving need it.

1. In the Client Area, open your hosting account and find **Free SSL Certificates**.
2. Request a certificate for your subdomain and follow the steps until it shows **Issued** and **Installed**. Free InfinityFree subdomains are often covered automatically; if the site already opens with `https://`, this step is done.
3. Open `https://your-subdomain` in a browser and check for the padlock.

Do this before uploading: the package sends every `http://` visit to `https://`, so without a working certificate the site won't open.

## 3. Create the database

1. Open the **Control Panel** of the hosting account, then **MySQL Databases**.
2. Create a database named `pasakja`. InfinityFree adds a prefix, so the full name looks like `if0_12345678_pasakja`.
3. Note the four values shown on that page: **MySQL Host Name** (for example `sql123.infinityfree.com`), **MySQL DB Name**, **MySQL User Name**, and the password (the hosting account password, shown in the Client Area under Account details).
4. Click **phpMyAdmin** next to the database, open the **Import** tab, choose `install.sql`, and click **Import** (or **Go**).
5. On the left you should now see 26 tables, such as `users`, `rides` and `municipality_fares`.

## 4. Upload the app

1. In the Client Area, open **File Manager** for the account.
2. Open the `htdocs` folder. Delete the default file there (`index2.html` or similar), if any.
3. Upload `PASAKJA-upload.zip` into `htdocs`, then select it and choose **Extract**. When it finishes, `htdocs` should contain `index.html`, `.htaccess`, `sw.js`, the `assets` folder and the `api` folder. Delete the zip afterwards.
   - If the file manager can't extract it, unzip it on your computer and upload the contents of the `upload` folder with FileZilla (the FTP details are in the Client Area under FTP Details). Upload the contents, not the folder itself.
4. Open `htdocs/api/config.local.php` in the file manager's editor and replace the four `CHANGE-ME` values with the database values from step 3. Keep the quotes. Save.

Never share `config.local.php`: it holds the database password and the notification key.

## 5. Check that it works

1. Open `https://your-subdomain/api/health`. It should show `"database":"connected"`.
   - "The server is not configured yet": `config.local.php` is missing from `htdocs/api`.
   - "Database is unavailable": a database value in `config.local.php` is wrong.
2. Open `https://your-subdomain`. The PASAKJA welcome screen should appear.

## 6. Make yourself (and each developer) admin

PASAKJA has no default admin account, so nobody can sign in as admin with a known password.

1. On the live site, sign up as a passenger with your own phone number and email; choose your own password.
2. In phpMyAdmin, open the **SQL** tab and run (with your own email):

   ```sql
   UPDATE users SET role = 'admin' WHERE email = 'your-email@example.com';
   ```

3. Sign out and sign in again: you now see the Dashboard.
4. Repeat for each developer who should be an admin.

## 7. Set up the starting data

In the Dashboard:

- **Fares:** the sample fares are already there. Save a town's fare only after the LGU confirms it; saving removes the "Sample fare" label for passengers.
- **Fares → Towns and tricycle colors:** check the colors (Carmen is pink; on a database installed before December 1, 2026, set it here).
- **SOS:** add the emergency numbers you have; empty ones show "Number not configured".

## 8. Install it on phones like an app

PASAKJA installs from the browser and then works like a Play Store app: its logo on the home screen and in the app list, opening full screen without the browser bar. This needs HTTPS (step 2).

**Android (Chrome, Samsung Internet or Edge)**

1. Open `https://your-subdomain`.
2. Tap **Install** if Chrome offers it at the bottom of the screen, or open the browser menu (⋮) and tap **Install app** or **Add to Home screen**.
3. Confirm. The PASAKJA icon appears on the home screen; open the app from there.

**iPhone (Safari only)**

1. Open `https://your-subdomain` in Safari.
2. Tap **Share**, then **Add to Home Screen**, then **Add**.
3. Open PASAKJA from the home-screen icon. On iPhone, notifications work only when PASAKJA is opened this way.

Give the respondents these steps together with the link.

**Why not the Play Store?** Publishing there needs a Google Play developer account, which has a one-time fee (US$25), so the free soft launch installs from the browser instead. On the phone it looks and works the same. If the project later pays the fee, a Play Store version can be packaged from this same site (for example with PWABuilder) without rewriting the app.

## 9. Soft-launch checklist

Test these with two phones (one passenger, one driver) before giving the link to the respondents:

- [ ] Install PASAKJA on both phones (step 8); the logo shows on the home screen and the app opens full screen
- [ ] Sign up as a passenger; sign up as a driver with a valid ID photo
- [ ] Admin approves the driver (Dashboard → Drivers → Review ID) and checks the franchise town
- [ ] Driver goes online; the phone asks for location and it works
- [ ] Passenger books a ride in the driver's franchise town; the fare shows "Sample fare"
- [ ] Driver receives and accepts; passenger sees the driver, the plate and "Blue tricycle · Carrascal" (or the town's color)
- [ ] Live tracking moves; the trip completes; the passenger rates the driver
- [ ] Notifications: Profile → Notifications → on, then book a ride (test on a real phone)
- [ ] Shared trip link opens without signing in
- [ ] SOS reaches the admin

Write down anything that fails; that list becomes part of the Week 12 deployment verification and the Week 13 issue log.

## Good to know about the free host

- **Daily limits:** InfinityFree limits how much traffic a free site may use each day. A soft launch with about 25 people is well within it, but keep phones from staying on the live-tracking screen for hours.
- **Outside services:** street routes, place names and phone notifications call outside servers. If one is blocked or slow on the host, the app falls back (straight-line routes, "Map pin" names), but tell the developer so it can be checked.
- **Backups:** before and after each test day, open phpMyAdmin → **Export** → **Quick** → **Go**, and keep the `.sql` file on your computer and in Google Drive. To restore, import that file into an empty database.
- **Updates:** a code change means uploading the changed files again. The developer rebuilds the package with `npm run build` and then `php scripts/deploy/build-package.php` (and `bash scripts/deploy/build-install-sql.sh` when the database changed). Upload the new files but keep the live `api/config.local.php`: the rebuilt package has new notification keys and empty database values. The database and the settings in the Dashboard stay as they are.
- **Accounts on the live site are separate from the computer at home:** the demo accounts and test data there are not uploaded.

## After the LGU visits

Enter the official fares in Dashboard → Fares and save each town; the "Sample fare" label disappears for that town at once. If a town charges per passenger, by barangay or zone, or a different fare going back, tell the developer first: that needs a change in the app.
