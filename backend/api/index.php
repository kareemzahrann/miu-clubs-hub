<?php
/**
 * MIU Clubs Hub REST API. Every request goes through the Router (front controller):
 * see backend/src/Core/Router.php for the list of actions.
 */
declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

Router::handle();
