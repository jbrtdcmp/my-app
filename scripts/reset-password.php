<?php
declare(strict_types=1);

// Sets a new password for one PASAKJA account from the command line — for when the only
// admin has forgotten theirs and the in-app "Forgot password?" has nobody to answer it.
// The account owner types the new password (hidden on Windows and Linux); it is never printed.
// Usage, from any folder:
//   C:\xampp\php\php.exe C:\xampp\htdocs\PASAKJA-main\scripts\reset-password.php you@example.com
// The account can also be given by phone number (0917…, 917… or +63917…).

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
// Typed at a keyboard (hide the password) or piped in by a test? Checked before anything is read.
$interactive = @stream_isatty(STDIN);

require __DIR__ . '/../api/features_service.php';
$config = require __DIR__ . '/../api/config.local.php';

$identifier = trim($argv[1] ?? '');
if ($identifier === '') {
    fwrite(STDERR, "Usage: php scripts/reset-password.php <email or phone number>\n");
    exit(1);
}

$pdo = new PDO(
    "mysql:host={$config['db_host']};port=" . ($config['db_port'] ?? '3306') . ";dbname={$config['db_name']};charset=utf8mb4",
    $config['db_user'],
    $config['db_password'] ?? '',
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC],
);
$stmt = $pdo->prepare('SELECT id, full_name, phone, email, role FROM users WHERE deleted_at IS NULL AND (email = :email OR phone = :phone OR phone = :raw) LIMIT 1');
$stmt->execute(['email' => strtolower($identifier), 'phone' => normalizePhilippinePhone($identifier), 'raw' => $identifier]);
$user = $stmt->fetch();
if (!$user) {
    fwrite(STDERR, "No account matches \"{$identifier}\".\n");
    exit(1);
}
echo "Account: {$user['full_name']} ({$user['role']})\n";

/** Reads one line without showing it. Piped input (for automated tests) is read as is. */
function readHidden(string $prompt, bool $interactive): string
{
    if (!$interactive) return rtrim((string)fgets(STDIN), "\r\n");
    if (PHP_OS_FAMILY === 'Windows') {
        $command = 'powershell -NoProfile -Command "$p = Read-Host -AsSecureString \'' . $prompt . '\'; '
            . '[Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($p))"';
        return rtrim((string)shell_exec($command), "\r\n");
    }
    echo "{$prompt}: ";
    system('stty -echo');
    $line = fgets(STDIN);
    system('stty echo');
    echo "\n";
    return rtrim((string)$line, "\r\n");
}

$password = readHidden('New password (at least 8 characters)', $interactive);
$again = readHidden('Type the new password again', $interactive);
if (strlen($password) < 8) {
    fwrite(STDERR, "The password must be at least 8 characters. Nothing was changed.\n");
    exit(1);
}
if ($password !== $again) {
    fwrite(STDERR, "The two passwords didn't match. Nothing was changed.\n");
    exit(1);
}

$pdo->beginTransaction();
$pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([password_hash($password, PASSWORD_DEFAULT), $user['id']]);
// Sign out every device, and lift any lock from earlier wrong passwords.
$pdo->prepare('UPDATE api_tokens SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ? AND revoked_at IS NULL')->execute([$user['id']]);
$keys = array_values(array_filter([(string)$user['phone'], strtolower((string)($user['email'] ?? '')), "user:{$user['id']}"]));
$pdo->prepare("DELETE FROM auth_attempts WHERE identifier IN (" . implode(', ', array_fill(0, count($keys), '?')) . ") AND kind IN ('login', 'password')")->execute($keys);
$pdo->commit();

echo "Password changed for {$user['full_name']}. Sign in with " . ($user['email'] ? "{$user['email']} or " : '') . "{$user['phone']} and the new password.\n";
echo "Any devices that were signed in have been signed out.\n";
