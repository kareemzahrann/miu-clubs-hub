<?php
/**
 * Sends the JSON answer of an API request.
 *
 * E-mails queued by a successful action (notification copies) are sent after the answer reaches the
 * browser, so pages never wait for the mail server. After a failed action they are dropped, because
 * its database changes were rolled back.
 */
declare(strict_types=1);

final class Response
{
    public static function json(array $payload, int $status = 200): never
    {
        http_response_code($status);
        $json = jenc($payload);
        $sendMail = !empty($payload['ok']) && Notifier::$queue && Notifier::mailEnabled();
        if ($sendMail) {
            header('Content-Length: ' . strlen($json));
            header('Connection: close');
        }
        echo $json;
        if ($sendMail) {
            Notifier::deliverLater();
        }
        exit;
    }

    /** The answer to every successful POST: the action's result plus the refreshed data for this user. */
    public static function withState(mixed $value): never
    {
        $me = Auth::user(true);
        self::json(['ok' => true, 'value' => $value, 'userId' => $me['id'] ?? null, 'data' => StatePresenter::build($me)]);
    }
}
