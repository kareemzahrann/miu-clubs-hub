<?php
/**
 * Sets up real e-mail for MIU Clubs Hub (run by "Start MIU Clubs Hub.bat", or: php backend/tools/setup-mail.php).
 * Asks for the Gmail address and App Password, saves them in backend/config.local.php
 * (never committed to GitHub) and sends a test e-mail to check they work.
 *
 *   php backend/tools/setup-mail.php            ask (only if e-mail isn't set up yet)
 *   php backend/tools/setup-mail.php --change   ask again, to change the account
 *   php backend/tools/setup-mail.php --status   just print whether e-mail is on
 */
declare(strict_types=1);

require __DIR__ . '/../lib/core.php';
require __DIR__ . '/../lib/notify.php';
require __DIR__ . '/../lib/mailer.php';

$args = array_slice($argv, 1);
$m = config('mail');
if (in_array('--status', $args, true)) {
    echo mail_enabled() ? "      Real e-mail: ON, sent as \"{$m['from_name']}\" <" . ($m['from'] ?: $m['username']) . ">\n" : "      Real e-mail: OFF (sign-up e-mails only go to the demo inbox)\n";
    exit(0);
}
if (mail_enabled() && !in_array('--change', $args, true)) {
    exit(0);
}

$ask = static function (string $q): string {
    echo $q;
    $line = fgets(STDIN);
    return $line === false ? '' : trim($line);
};

echo "\n  ===== Real e-mail for sign-ups (one time) =====\n";
echo "  MIU Clubs Hub can e-mail activation and password-reset links to the real address.\n";
echo "  You need a Gmail account for the site (e.g. miuclubshub@gmail.com) with 2-Step Verification on,\n";
echo "  and an App Password from https://myaccount.google.com/apppasswords (16 letters).\n";
echo "  Press Enter without typing anything to skip; you'll be asked again next time.\n\n";

$user = strtolower($ask('  Gmail address for MIU Clubs Hub: '));
if ($user === '') {
    echo "  Skipped. E-mails will only appear in the demo inbox for now.\n\n";
    exit(0);
}
if (!filter_var($user, FILTER_VALIDATE_EMAIL)) {
    echo "  [!] That isn't an e-mail address. Skipped; run the start file again to retry.\n\n";
    exit(0);
}
$pass = str_replace(' ', '', $ask('  App Password (16 letters, spaces are fine): '));
if ($pass === '') {
    echo "  Skipped.\n\n";
    exit(0);
}
$host = str_ends_with($user, '@gmail.com') || str_ends_with($user, '@googlemail.com') ? 'smtp.gmail.com' : 'smtp.office365.com';
// MIU_SETUP_HOST / MIU_SETUP_PORT: only for testing against a local mail server.
$test = getenv('MIU_SETUP_HOST') ?: null;
$settings = [
    'mail' => [
        'enabled' => true,
        'host' => $test ?? $host,
        'port' => (int) (getenv('MIU_SETUP_PORT') ?: 587),
        'secure' => 'tls',
        'username' => $user,
        'password' => $pass,
        'from' => $user,
        'from_name' => 'MIU Clubs Hub',
    ] + ($test ? ['allow_self_signed' => true] : []),
];

echo "\n  Sending a test e-mail to $user ...\n";
$err = smtp_send_all([[
    $user,
    'MIU Clubs Hub e-mail is working',
    "This is a test from MIU Clubs Hub. Sign-up and password-reset e-mails will now be sent from this account.\n",
    email_html('MIU Clubs Hub e-mail is working', 'This is a test from MIU Clubs Hub. Sign-up and password-reset e-mails will now be sent from this account.', null),
]], $settings['mail']);
if ($err !== null) {
    echo "  [!] It didn't work: $err\n";
    echo "      Nothing was saved. Check the address and App Password, then run the start file again.\n\n";
    exit(0);
}
$file = __DIR__ . '/../config.local.php';
$php = "<?php\n// Mail account for MIU Clubs Hub, written by backend/tools/setup-mail.php.\n// This file is in .gitignore: it never goes to GitHub. Delete it to turn real e-mail off.\nreturn " . var_export($settings, true) . ";\n";
if (file_put_contents($file, $php) === false) {
    echo "  [!] Could not save backend/config.local.php.\n\n";
    exit(0);
}
echo "  Done! Check the inbox of $user for the test e-mail.\n";
echo "  From now on, everyone who signs up gets their activation e-mail from \"MIU Clubs Hub\".\n\n";
