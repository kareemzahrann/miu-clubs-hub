<?php
// Mail account for MIU Clubs Hub, written by backend/tools/setup-mail.php.
// This file is in .gitignore: it never goes to GitHub. Delete it to turn real e-mail off.
return array (
  'mail' => 
  array (
    'enabled' => true,
    'host' => 'smtp.gmail.com',
    'port' => 587,
    'secure' => 'tls',
    'username' => 'miuclubshub@gmail.com',
    'password' => 'wmjmbajizwhjeiox',
    'from' => 'miuclubshub@gmail.com',
    'from_name' => 'MIU Clubs Hub',
  ),
);
