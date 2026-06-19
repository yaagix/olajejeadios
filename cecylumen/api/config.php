<?php

$defaults = require __DIR__ . '/config.example.php';

$localPath = __DIR__ . '/config.local.php';
if (is_readable($localPath)) {
    $local = require $localPath;
    $defaults = array_replace_recursive($defaults, $local);
}

return $defaults;
