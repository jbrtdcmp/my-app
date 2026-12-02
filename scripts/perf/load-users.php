<?php
// Helper for scripts/perf/load-test.mjs (LOCAL database only).
//   create N  makes N test passengers with reserved numbers +639997000001, +639997000002, ...
//             The password comes from the PERF_PASSWORD environment variable and is never printed.
//   info      prints the database and PHP versions for the test log.
// The accounts, their rides and their sign-in records are removed by scripts/uat/test-data.php restore.
$config = require __DIR__ . '/../../api/config.local.php';
$pdo = new PDO("mysql:host={$config['db_host']};port=" . ($config['db_port'] ?? '3306') . ";dbname={$config['db_name']};charset=utf8mb4", $config['db_user'], $config['db_password'] ?? '', [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);

$command = $argv[1] ?? '';
if ($command === 'create') {
    $count = max(1, min(500, (int)($argv[2] ?? 100)));
    $password = (string)getenv('PERF_PASSWORD');
    if (strlen($password) < 8) {
        fwrite(STDERR, "PERF_PASSWORD is missing or shorter than 8 characters.\n");
        exit(1);
    }
    $towns = ['Carrascal', 'Cantilan', 'Madrid', 'Carmen', 'Lanuza'];
    $hash = password_hash($password, PASSWORD_DEFAULT);
    $insert = $pdo->prepare("INSERT INTO users (full_name, phone, email, municipality, password_hash, role, terms_accepted_at, terms_version) VALUES (?, ?, NULL, ?, ?, 'passenger', CURRENT_TIMESTAMP, '2026-11-26')");
    $pdo->beginTransaction();
    for ($i = 1; $i <= $count; $i++) {
        $insert->execute([sprintf('Load Test Passenger %03d', $i), sprintf('+63999700%04d', $i), $towns[($i - 1) % 5], $hash]);
    }
    $pdo->commit();
    echo "created {$count} test passengers\n";
    exit;
}
if ($command === 'info') {
    echo 'MariaDB ' . $pdo->query('SELECT VERSION()')->fetchColumn() . '; PHP ' . PHP_VERSION . "\n";
    exit;
}
fwrite(STDERR, "Usage: php load-users.php create <count> | info\n");
exit(1);
