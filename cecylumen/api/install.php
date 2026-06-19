<?php
/**
 * Asistente de instalación (ejecutar una vez):
 * http://localhost/cecylumen/api/install.php
 * Elimina este archivo después de configurar la base de datos.
 */
declare(strict_types=1);

function splitSqlStatements(string $sql): array
{
    $statements = [];
    $buffer = '';

    foreach (preg_split('/\R/', $sql) as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || str_starts_with($trimmed, '--')) {
            continue;
        }

        $buffer .= $line . "\n";
        if (str_ends_with(rtrim($line), ';')) {
            $statements[] = trim($buffer);
            $buffer = '';
        }
    }

    if (trim($buffer) !== '') {
        $statements[] = trim($buffer);
    }

    return array_values(array_filter($statements));
}

$config = require __DIR__ . '/config.php';
$db = $config['db'];
$schemaPath = dirname(__DIR__) . '/sql/schema.sql';
$result = null;
$error = null;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $host = trim($_POST['host'] ?? $db['host']);
    $user = trim($_POST['user'] ?? $db['user']);
    $pass = (string) ($_POST['password'] ?? $db['password']);
    $name = trim($_POST['name'] ?? $db['name']);

    try {
        $pdo = new PDO(
            "mysql:host={$host};port=" . (int) $db['port'] . ";charset=utf8mb4",
            $user,
            $pass,
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
        );

        $pdo->exec("CREATE DATABASE IF NOT EXISTS `{$name}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
        $pdo->exec("USE `{$name}`");

        if (!is_readable($schemaPath)) {
            throw new RuntimeException('No se encontró sql/schema.sql');
        }

        $sql = file_get_contents($schemaPath);
        foreach (splitSqlStatements($sql) as $statement) {
            $pdo->exec($statement);
        }

        $localConfig = "<?php\nreturn [\n    'db' => [\n        'host' => " . var_export($host, true) . ",\n        'user' => " . var_export($user, true) . ",\n        'password' => " . var_export($pass, true) . ",\n        'name' => " . var_export($name, true) . ",\n    ],\n];\n";
        file_put_contents(__DIR__ . '/config.local.php', $localConfig);

        $result = "Base de datos «{$name}» lista. config.local.php actualizado. Ya puedes usar registro/login.";
    } catch (Throwable $e) {
        $error = $e->getMessage();
    }
}
?>
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Instalar CecyLumen API</title>
    <style>
        body { font-family: system-ui, sans-serif; max-width: 520px; margin: 2rem auto; padding: 0 1rem; }
        label { display: block; margin-top: 1rem; font-weight: 600; }
        input { width: 100%; padding: 0.5rem; margin-top: 0.25rem; box-sizing: border-box; }
        button { margin-top: 1.25rem; padding: 0.6rem 1.2rem; cursor: pointer; }
        .ok { color: #15803d; background: #f0fdf4; padding: 1rem; border-radius: 8px; }
        .err { color: #b91c1c; background: #fef2f2; padding: 1rem; border-radius: 8px; }
    </style>
</head>
<body>
    <h1>Instalar API CecyLumen</h1>
    <p>Conecta a MySQL, crea la base <strong>cecylumen</strong> e importa las tablas de <code>sql/schema.sql</code>.</p>

    <?php if ($result): ?>
        <p class="ok"><?= htmlspecialchars($result) ?></p>
        <p><a href="../html/registro.html">Ir a registro</a> · <a href="./health">Probar API</a></p>
    <?php else: ?>
        <?php if ($error): ?>
            <p class="err"><?= htmlspecialchars($error) ?></p>
        <?php endif; ?>
        <form method="post">
            <label>Host<input name="host" value="<?= htmlspecialchars($db['host']) ?>" required></label>
            <label>Usuario<input name="user" value="<?= htmlspecialchars($db['user']) ?>" required></label>
            <label>Contraseña<input name="password" type="password" value=""></label>
            <label>Base de datos<input name="name" value="<?= htmlspecialchars($db['name']) ?>" required></label>
            <button type="submit">Instalar base de datos</button>
        </form>
    <?php endif; ?>
</body>
</html>
