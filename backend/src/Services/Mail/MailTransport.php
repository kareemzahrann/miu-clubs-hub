<?php
/**
 * How an e-mail leaves the server (Strategy pattern).
 *
 * Mailer only talks to this interface, so the way mail is delivered can change (SMTP today,
 * an e-mail API or a test double tomorrow) without changing the code that sends account e-mails.
 */
declare(strict_types=1);

interface MailTransport
{
    /** Sends one message; throws MailError when the server refuses it. */
    public function send(string $from, string $fromName, string $to, string $subject, string $text, string $html): void;

    /** True while the connection can still be used for the next message. */
    public function alive(): bool;

    /** Abandons a half-sent message so the next one can start. */
    public function reset(): void;

    public function close(): void;
}
