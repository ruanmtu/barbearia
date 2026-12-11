<?php
declare(strict_types=1);

function cfg(): array {
    static $c = null;
    if ($c === null) {
        $c = require __DIR__ . '/config.php';
    }
    return $c;
}

function pdo(): PDO {
    static $p = null;
    if ($p === null) {
        $c = cfg();
        $p = new PDO($c['db_dsn'], $c['db_user'], $c['db_pass'], [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
    }
    return $p;
}

// Trava as linhas dos barbeiros durante o agendamento (evita dois clientes no mesmo horário)
function lockSql(): string {
    return cfg()['db_driver'] === 'mysql' ? ' FOR UPDATE' : '';
}
