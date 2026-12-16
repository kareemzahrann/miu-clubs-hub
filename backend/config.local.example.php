<?php
/**
 * Copy this file to backend/config.local.php and fill it in. config.local.php is in .gitignore,
 * so your password never goes to GitHub.
 *
 * Gmail: turn on 2-Step Verification for the account, then create an App Password at
 * https://myaccount.google.com/apppasswords and paste the 16 characters below (not your normal password).
 * Outlook / Office 365: host smtp.office365.com, port 587, secure tls (your admin may need to allow SMTP).
 */
return [
    'mail' => [
        'enabled' => true,
        'host' => 'smtp.gmail.com',
        'port' => 587,
        'secure' => 'tls',
        'username' => 'your.address@gmail.com',
        'password' => 'abcd efgh ijkl mnop',
        'from' => 'your.address@gmail.com',
        'from_name' => 'MIU Clubs Hub',
    ],
    // Optional: the address people open the site at, used for links in e-mails.
    // 'app_url' => 'http://localhost/miu-clubs-hub',
];
