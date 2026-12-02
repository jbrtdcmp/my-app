<?php
// Assembles the InfinityFree upload: the built app (dist/) and the PHP API, with a live-server
// config.local.php that has new notification keys and four database values to fill in.
// Writes deploy/ (git-ignored). Secrets are never printed.
// Run from the project folder: npm run build, then php scripts/deploy/build-package.php
// (rebuild database/install.sql first with bash scripts/deploy/build-install-sql.sh if the database changed).
declare(strict_types=1);
$root = str_replace(DIRECTORY_SEPARATOR, '/', dirname(__DIR__, 2));
$out = "$root/deploy";
$site = "$out/upload";

function removeTree(string $path): void
{
    if (!file_exists($path)) return;
    if (is_file($path) || is_link($path)) { unlink($path); return; }
    foreach (scandir($path) as $item) if ($item !== '.' && $item !== '..') removeTree("$path/$item");
    rmdir($path);
}
function copyTree(string $from, string $to): int
{
    $count = 0;
    if (!is_dir($to)) mkdir($to, 0777, true);
    foreach (scandir($from) as $item) {
        if ($item === '.' || $item === '..') continue;
        if (is_dir("$from/$item")) $count += copyTree("$from/$item", "$to/$item");
        else { copy("$from/$item", "$to/$item"); $count++; }
    }
    return $count;
}

if (!is_file("$root/dist/index.html")) { fwrite(STDERR, "Run npm run build first.\n"); exit(1); }
removeTree($out);
mkdir("$site/api", 0777, true);

// 1. The built app, including .htaccess, sw.js, the manifest and icons.
$appFiles = copyTree("$root/dist", $site);

// 2. The API code (never the local config or the example).
$apiFiles = 0;
foreach (['index.php', 'feature_routes.php', 'features_service.php', 'fare_service.php', 'dispatch_service.php', 'ride_status.php', 'web_push.php', '.htaccess'] as $file) {
    copy("$root/api/$file", "$site/api/$file");
    $apiFiles++;
}

// 3. A config for the live server with its own notification keys.
$keys = (string)shell_exec('"' . PHP_BINARY . '" "' . $root . '/scripts/generate-vapid-keys.php"');
if (!preg_match("/'vapid_public_key' => '([^']+)'/", $keys, $public) || !preg_match("/'vapid_private_key_pem' => ('(?:[^'\\\\]|\\\\.)*')/s", $keys, $private)) {
    fwrite(STDERR, "Could not create the notification keys.\n");
    exit(1);
}
$config = <<<PHP
<?php
// PASAKJA settings for the live server. Fill in the four database values marked CHANGE-ME,
// copied from InfinityFree: Control Panel > MySQL Databases (host, database name, user)
// and Client Area > your account > Account details (the hosting account password).
// Keep this file private: it holds the database password and the notification key.
return [
    'db_host' => 'CHANGE-ME',      // MySQL host name, for example sql123.infinityfree.com
    'db_port' => '3306',
    'db_name' => 'CHANGE-ME',      // for example if0_12345678_pasakja
    'db_user' => 'CHANGE-ME',      // for example if0_12345678
    'db_password' => 'CHANGE-ME',  // the hosting account (vPanel) password
    // The app and the API share one address, so no other sites need to be allowed.
    'allowed_origins' => [],
    'timezone' => 'Asia/Manila',
    // Street routes and place names (free OpenStreetMap services).
    'osrm_base_url' => 'https://router.project-osrm.org',
    'osrm_user_agent' => 'PASAKJA/1.0 (tricycle ride booking)',
    'nominatim_base_url' => 'https://nominatim.openstreetmap.org',
    // Phone notifications (Web Push). These keys belong to this server only.
    'vapid_public_key' => '{$public[1]}',
    'vapid_private_key_pem' => {$private[1]},
];

PHP;
file_put_contents("$site/api/config.local.php", $config);
$check = (string)shell_exec('"' . PHP_BINARY . '" -l "' . "$site/api/config.local.php" . '"');
if (!str_contains($check, 'No syntax errors')) { fwrite(STDERR, "The generated config has a syntax error.\n"); exit(1); }

// 4. The database file and the guide next to the upload folder.
copy("$root/database/install.sql", "$out/install.sql");
if (is_file("$root/docs/DEPLOY_INFINITYFREE.md")) copy("$root/docs/DEPLOY_INFINITYFREE.md", "$out/DEPLOY_INFINITYFREE.md");

// 5. One zip of the upload folder, for the InfinityFree file manager.
$zip = new ZipArchive();
$zip->open("$out/PASAKJA-upload.zip", ZipArchive::CREATE | ZipArchive::OVERWRITE);
$it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($site, FilesystemIterator::SKIP_DOTS));
$zipped = 0;
foreach ($it as $file) {
    $relative = str_replace('\\', '/', substr($file->getPathname(), strlen($site) + 1));
    $zip->addFile($file->getPathname(), $relative);
    $zipped++;
}
$zip->close();

echo "app files: $appFiles, api files: $apiFiles, zipped: $zipped\n";
echo "config.local.php: new notification keys, 4 database values to fill in\n";
foreach (['.htaccess', 'index.html', 'sw.js', 'manifest.webmanifest', 'api/.htaccess', 'api/index.php', 'api/config.local.php'] as $must) {
    echo str_pad($must, 24) . (is_file("$site/$must") ? 'present' : 'MISSING') . "\n";
}
