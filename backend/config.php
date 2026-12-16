<?php
/**
 * Application settings. Every value can be overridden with an environment variable
 * (useful on a real server), otherwise the XAMPP defaults below are used.
 * You can also create backend/config.local.php returning an array of overrides.
 */
declare(strict_types=1);

$env = static fn(string $key, $default) => ($v = getenv($key)) === false || $v === '' ? $default : $v;

$config = [
    'db' => [
        'host' => $env('MIU_DB_HOST', '127.0.0.1'),
        'port' => (int) $env('MIU_DB_PORT', 3306),
        'name' => $env('MIU_DB_NAME', 'miu_clubs_hub'),
        'user' => $env('MIU_DB_USER', 'root'),
        'pass' => $env('MIU_DB_PASS', ''),
    ],
    // Interview dates and times are entered in local university time.
    'timezone' => $env('MIU_TIMEZONE', 'Africa/Cairo'),
    // Demo mode enables: one-click demo logins, "Reset demo data" and the simulated mail inbox.
    // Turn it OFF on a real deployment.
    'demo_mode' => filter_var($env('MIU_DEMO_MODE', 'true'), FILTER_VALIDATE_BOOLEAN),
    'demo_accounts' => ['u_student', 'u_clubadmin', 'u_admin', 'u_mgr_utopia', 'u_mgr_theatre', 'u_mgr_warsha', 'u_mgr_tuners'],
    // Only students with a university address can sign up.
    'allowed_email_domain' => 'miuegypt.edu.eg',
    // Student e-mails carry the 2-digit entry year (kareem2401469 -> 24). Years before this are refused.
    'min_student_year' => 15,
    'session_days' => 30,
    'reset_link_hours' => 2,
    // Failed logins allowed per e-mail address in 15 minutes before it is temporarily locked.
    'max_login_attempts' => 5,
    // Address of the site, used for links inside e-mails. Empty = worked out from the request
    // (e.g. http://localhost/miu-clubs-hub). Set it on a real server: https://clubs.miuegypt.edu.eg
    'app_url' => $env('MIU_APP_URL', ''),
    // Real e-mail (activation and password-reset links) through an SMTP server.
    // Put your settings and password in backend/config.local.php (never committed); see config.local.example.php.
    'mail' => [
        'enabled' => filter_var($env('MIU_MAIL_ENABLED', 'false'), FILTER_VALIDATE_BOOLEAN),
        'host' => $env('MIU_MAIL_HOST', 'smtp.gmail.com'),
        'port' => (int) $env('MIU_MAIL_PORT', 587),
        'secure' => $env('MIU_MAIL_SECURE', 'tls'),       // 'tls' (587, STARTTLS), 'ssl' (465) or 'none'
        'username' => $env('MIU_MAIL_USER', ''),
        'password' => $env('MIU_MAIL_PASS', ''),
        'from' => $env('MIU_MAIL_FROM', ''),              // usually the same as username
        'from_name' => $env('MIU_MAIL_FROM_NAME', 'MIU Clubs Hub'),
        'allow_self_signed' => false,                     // only for testing with a local mail server
        // Never send real e-mail to the built-in demo accounts: their addresses are made up but look
        // like real MIU addresses. Accounts people register themselves always get real e-mail.
        'skip_demo_accounts' => true,
        // Addresses that never get real e-mail: the made-up students the automated tests sign up.
        'never_send_pattern' => '/^tester\d{7}@/i',
        // Limits (when real e-mail is on), so nobody can flood an inbox or use up the account's daily quota.
        'max_per_address_per_hour' => 3,    // activation / reset e-mails to one address
        'max_requests_per_ip_per_hour' => 10, // sign-up, resend and reset requests from one network
    ],
];

$local = __DIR__ . '/config.local.php';
if (is_file($local)) {
    $config = array_replace_recursive($config, require $local);
}

return $config;
