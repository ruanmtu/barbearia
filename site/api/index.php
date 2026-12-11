<?php
declare(strict_types=1);

require __DIR__ . '/db.php';

$c = cfg();
date_default_timezone_set($c['fuso']);
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
session_set_cookie_params([
    'lifetime' => 0,
    'path'     => '/',
    'httponly' => true,
    'samesite' => 'Lax',
    'secure'   => !empty($_SERVER['HTTPS']),
]);
session_start();

function out(array $dados, int $codigo = 200): void {
    http_response_code($codigo);
    echo json_encode($dados, JSON_UNESCAPED_UNICODE);
    exit;
}

function erro(string $msg, int $codigo = 400): void {
    out(['erro' => $msg], $codigo);
}

// Ações que alteram dados exigem POST com JSON (bloqueia envio de formulário de outro site)
function corpo(): array {
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') erro('Use POST.', 405);
    if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') === false) erro('Formato inválido.', 415);
    $j = json_decode(file_get_contents('php://input') ?: '', true);
    if (!is_array($j)) erro('JSON inválido.');
    return $j;
}

function exigeLogin(): void {
    if (empty($_SESSION['uid'])) erro('Faça login para continuar.', 401);
}

function hm(int $m): string {
    return sprintf('%02d:%02d', intdiv($m, 60), $m % 60);
}

function dataValida(string $d): bool {
    $x = DateTime::createFromFormat('!Y-m-d', $d);
    return $x !== false && $x->format('Y-m-d') === $d;
}

// Data precisa ser de hoje em diante e dentro da janela de agendamento
function janelaOk(string $d): bool {
    $c = cfg();
    $hoje = new DateTime('today');
    $fim = (clone $hoje)->modify('+' . ($c['dias_janela'] - 1) . ' days');
    $x = new DateTime($d);
    return $x >= $hoje && $x <= $fim;
}

function telefoneValido(string $t): ?string {
    $d = preg_replace('/\D/', '', $t) ?? '';
    if (strlen($d) === 10 || strlen($d) === 11) $d = '55' . $d;
    return (strlen($d) >= 12 && strlen($d) <= 13) ? $d : null;
}

function servico(int $id): ?array {
    $s = pdo()->prepare('SELECT id, nome, duracao_min, preco FROM servicos WHERE id = ? AND ativo = 1');
    $s->execute([$id]);
    $r = $s->fetch();
    if (!$r) return null;
    return [
        'id'      => (int)$r['id'],
        'nome'    => $r['nome'],
        'duracao' => (int)$r['duracao_min'],
        'preco'   => (float)$r['preco'],
    ];
}

// Horários livres num dia, para um serviço de duração $dur.
// Retorna cada horário com o primeiro barbeiro livre naquele momento.
function slotsLivres(string $data, int $dur): array {
    $c = cfg();
    $barbeiros = pdo()->query('SELECT id FROM barbeiros WHERE ativo = 1 ORDER BY id')->fetchAll(PDO::FETCH_COLUMN);
    if (!$barbeiros) return [];

    $st = pdo()->prepare("SELECT barbeiro_id, inicio_min, fim_min FROM agendamentos WHERE data = ? AND status <> 'cancelado'");
    $st->execute([$data]);
    $ocup = [];
    foreach ($st->fetchAll() as $r) {
        $ocup[(int)$r['barbeiro_id']][] = [(int)$r['inicio_min'], (int)$r['fim_min']];
    }

    $agora = new DateTime('now');
    $minAgora = (int)$agora->format('H') * 60 + (int)$agora->format('i');
    $ehHoje = $data === $agora->format('Y-m-d');

    $res = [];
    for ($t = $c['abertura']; $t + $dur <= $c['fechamento']; $t += $c['passo']) {
        if ($ehHoje && $t <= $minAgora) continue; // horário que já passou
        foreach ($barbeiros as $b) {
            $livre = true;
            foreach (($ocup[(int)$b] ?? []) as [$i, $f]) {
                if ($t < $f && $i < $t + $dur) { $livre = false; break; }
            }
            if ($livre) {
                $res[] = ['ini' => $t, 'hora' => hm($t), 'barbeiro_id' => (int)$b];
                break;
            }
        }
    }
    return $res;
}

try {
    $a = (string)($_GET['a'] ?? '');

    switch ($a) {

        // ---------- Público (cliente) ----------
        case 'info':
            out([
                'nome'       => $c['nome'],
                'endereco'   => $c['endereco'],
                'telefone'   => $c['telefone'],
                'abertura'   => hm($c['abertura']),
                'fechamento' => hm($c['fechamento']),
            ]);

        case 'servicos':
            $rows = pdo()->query('SELECT id, nome, duracao_min, preco FROM servicos WHERE ativo = 1 ORDER BY id')->fetchAll();
            out(['servicos' => array_map(fn($r) => [
                'id' => (int)$r['id'], 'nome' => $r['nome'],
                'duracao' => (int)$r['duracao_min'], 'preco' => (float)$r['preco'],
            ], $rows)]);

        case 'barbeiros':
            $rows = pdo()->query('SELECT id, nome FROM barbeiros WHERE ativo = 1 ORDER BY id')->fetchAll();
            out(['barbeiros' => array_map(fn($r) => ['id' => (int)$r['id'], 'nome' => $r['nome']], $rows)]);

        case 'datas':
            $sv = servico((int)($_GET['servico'] ?? 0));
            if (!$sv) erro('Serviço inválido.');
            $datas = [];
            $d = new DateTime('today');
            for ($i = 0; $i < $c['dias_janela']; $i++) {
                $iso = $d->format('Y-m-d');
                if (count(slotsLivres($iso, $sv['duracao'])) > 0) $datas[] = $iso;
                $d->modify('+1 day');
            }
            out(['datas' => $datas]);

        case 'horarios':
            $sv = servico((int)($_GET['servico'] ?? 0));
            if (!$sv) erro('Serviço inválido.');
            $data = (string)($_GET['data'] ?? '');
            if (!dataValida($data) || !janelaOk($data)) erro('Data indisponível.');
            out(['horarios' => array_map(
                fn($s) => ['ini' => $s['ini'], 'hora' => $s['hora']],
                slotsLivres($data, $sv['duracao'])
            )]);

        case 'agendar':
            $j = corpo();
            $nome = trim((string)($j['nome'] ?? ''));
            $tel = telefoneValido((string)($j['whatsapp'] ?? ''));
            $sv = servico((int)($j['servico_id'] ?? 0));
            $data = (string)($j['data'] ?? '');
            $ini = (int)($j['ini'] ?? -1);
            if (mb_strlen($nome) < 2 || mb_strlen($nome) > 80) erro('Informe seu nome (de 2 a 80 caracteres).');
            if (!$tel) erro('Informe um WhatsApp válido, com DDD.');
            if (!$sv) erro('Escolha um serviço.');
            if (!dataValida($data) || !janelaOk($data)) erro('Data indisponível.');

            $pdo = pdo();
            $pdo->beginTransaction();
            try {
                // Trava os barbeiros e recalcula os horários dentro da transação
                $pdo->query('SELECT id FROM barbeiros WHERE ativo = 1 ORDER BY id' . lockSql())->fetchAll();
                $escolhido = null;
                foreach (slotsLivres($data, $sv['duracao']) as $s) {
                    if ($s['ini'] === $ini) { $escolhido = $s; break; }
                }
                if (!$escolhido) {
                    $pdo->rollBack();
                    erro('Esse horário não está mais disponível. Escolha outro.', 409);
                }
                $ins = $pdo->prepare(
                    'INSERT INTO agendamentos (barbeiro_id, servico_id, data, inicio_min, fim_min, cliente, telefone, obs, preco, status)
                     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)'
                );
                $ins->execute([
                    $escolhido['barbeiro_id'], $sv['id'], $data, $ini, $ini + $sv['duracao'],
                    $nome, $tel, $sv['preco'], 'agendado',
                ]);
                $bn = pdo()->prepare('SELECT nome FROM barbeiros WHERE id = ?');
                $bn->execute([$escolhido['barbeiro_id']]);
                $barbeiroNome = (string)$bn->fetchColumn();
                $pdo->commit();
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
            out(['ok' => true, 'resumo' => [
                'cliente' => $nome, 'data' => $data, 'hora' => hm($ini),
                'servico' => $sv['nome'], 'barbeiro' => $barbeiroNome,
            ]]);

        // ---------- Login do barbeiro ----------
        case 'login':
            $j = corpo();
            $st = pdo()->prepare('SELECT id, usuario, senha_hash FROM usuarios WHERE usuario = ?');
            $st->execute([trim((string)($j['usuario'] ?? ''))]);
            $u = $st->fetch();
            if (!$u || !password_verify((string)($j['senha'] ?? ''), $u['senha_hash'])) {
                usleep(800000); // atrasa tentativas de adivinhar a senha
                erro('Usuário ou senha inválidos.', 401);
            }
            session_regenerate_id(true);
            $_SESSION['uid'] = (int)$u['id'];
            $_SESSION['usuario'] = $u['usuario'];
            out(['ok' => true, 'usuario' => $u['usuario']]);

        case 'me':
            out(['logado' => !empty($_SESSION['uid']), 'usuario' => $_SESSION['usuario'] ?? null]);

        case 'sair':
            $_SESSION = [];
            session_destroy();
            out(['ok' => true]);

        // Cria o primeiro login. Só funciona enquanto não existir nenhum usuário.
        case 'setup':
            $j = corpo();
            $tok = (string)($c['setup_token'] ?? '');
            if (strlen($tok) < 20 || !hash_equals($tok, (string)($j['token'] ?? ''))) erro('Token inválido.', 403);
            if ((int)pdo()->query('SELECT COUNT(*) FROM usuarios')->fetchColumn() > 0) erro('Já configurado.', 409);
            $usuario = trim((string)($j['usuario'] ?? ''));
            $senha = (string)($j['senha'] ?? '');
            if (strlen($usuario) < 3 || strlen($senha) < 8) erro('Usuário (mín. 3 caracteres) e senha (mín. 8) são obrigatórios.');
            pdo()->prepare('INSERT INTO usuarios (usuario, senha_hash) VALUES (?, ?)')
                ->execute([$usuario, password_hash($senha, PASSWORD_DEFAULT)]);
            out(['ok' => true]);

        // ---------- Área do barbeiro (exige login) ----------
        case 'agenda':
            exigeLogin();
            $data = (string)($_GET['data'] ?? '');
            if (!dataValida($data)) erro('Data inválida.');
            $st = pdo()->prepare(
                'SELECT a.id, a.inicio_min, a.fim_min, a.cliente, a.telefone, a.preco, a.status,
                        s.nome AS servico, b.nome AS barbeiro
                 FROM agendamentos a
                 JOIN servicos s ON s.id = a.servico_id
                 JOIN barbeiros b ON b.id = a.barbeiro_id
                 WHERE a.data = ?
                 ORDER BY a.inicio_min'
            );
            $st->execute([$data]);
            out(['agendamentos' => array_map(fn($r) => [
                'id'       => (int)$r['id'],
                'hora'     => hm((int)$r['inicio_min']),
                'fim'      => hm((int)$r['fim_min']),
                'cliente'  => $r['cliente'],
                'telefone' => $r['telefone'],
                'preco'    => (float)$r['preco'],
                'status'   => $r['status'],
                'servico'  => $r['servico'],
                'barbeiro' => $r['barbeiro'],
            ], $st->fetchAll())]);

        case 'status':
            exigeLogin();
            $j = corpo();
            $novo = $j['status'] ?? '';
            if (!in_array($novo, ['agendado', 'concluido', 'cancelado'], true)) erro('Status inválido.');
            pdo()->prepare('UPDATE agendamentos SET status = ? WHERE id = ?')->execute([$novo, (int)($j['id'] ?? 0)]);
            out(['ok' => true]);

        case 'excluir':
            exigeLogin();
            $j = corpo();
            pdo()->prepare('DELETE FROM agendamentos WHERE id = ?')->execute([(int)($j['id'] ?? 0)]);
            out(['ok' => true]);

        case 'barbeiro_salvar':
            exigeLogin();
            $j = corpo();
            $nome = trim((string)($j['nome'] ?? ''));
            if (mb_strlen($nome) < 2 || mb_strlen($nome) > 80) erro('Nome inválido.');
            pdo()->prepare('INSERT INTO barbeiros (nome) VALUES (?)')->execute([$nome]);
            out(['ok' => true]);

        case 'barbeiro_remover':
            exigeLogin();
            $j = corpo();
            $id = (int)($j['id'] ?? 0);
            $hoje = (new DateTime('today'))->format('Y-m-d');
            $n = pdo()->prepare("SELECT COUNT(*) FROM agendamentos WHERE barbeiro_id = ? AND status = 'agendado' AND data >= ?");
            $n->execute([$id, $hoje]);
            if ((int)$n->fetchColumn() > 0) erro('Este barbeiro tem agendamentos futuros. Conclua ou cancele antes de remover.', 409);
            pdo()->prepare('UPDATE barbeiros SET ativo = 0 WHERE id = ?')->execute([$id]);
            out(['ok' => true]);

        case 'servico_salvar':
            exigeLogin();
            $j = corpo();
            $nome = trim((string)($j['nome'] ?? ''));
            $dur = (int)($j['duracao'] ?? 0);
            $preco = (float)($j['preco'] ?? -1);
            if (mb_strlen($nome) < 2 || mb_strlen($nome) > 80) erro('Nome inválido.');
            if ($dur < 5 || $dur > 240) erro('Duração entre 5 e 240 minutos.');
            if ($preco < 0 || $preco > 9999) erro('Preço inválido.');
            pdo()->prepare('INSERT INTO servicos (nome, duracao_min, preco) VALUES (?, ?, ?)')->execute([$nome, $dur, $preco]);
            out(['ok' => true]);

        case 'servico_remover':
            exigeLogin();
            $j = corpo();
            pdo()->prepare('UPDATE servicos SET ativo = 0 WHERE id = ?')->execute([(int)($j['id'] ?? 0)]);
            out(['ok' => true]);

        default:
            erro('Ação inexistente.', 404);
    }
} catch (Throwable $e) {
    error_log('[agendamento] ' . $e->getMessage());
    erro('Erro interno. Tente novamente.', 500);
}
