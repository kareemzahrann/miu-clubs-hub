<?php
/**
 * An error the user should see: the message is shown as is, with the HTTP status.
 */
declare(strict_types=1);

/** Thrown by any action to stop with a user-facing message. */
final class ApiError extends RuntimeException
{
    public function __construct(string $message, public readonly int $status = 200)
    {
        parent::__construct($message);
    }
}
