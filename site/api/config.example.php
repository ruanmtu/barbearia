<?php
// Copie este arquivo para api/config.php NO SERVIDOR (pelo Gerenciador de arquivos)
// e preencha os dados. O config.php real NUNCA vai para o GitHub.
return [
    // Banco MySQL criado no hPanel
    'db_driver' => 'mysql',
    'db_dsn'    => 'mysql:host=localhost;dbname=SEU_BANCO;charset=utf8mb4',
    'db_user'   => 'SEU_USUARIO',
    'db_pass'   => 'SUA_SENHA_DO_BANCO',

    // Token para criar o primeiro login do barbeiro (use uma frase longa e secreta).
    // Depois do primeiro acesso criado, essa rota fica desativada.
    'setup_token' => 'TROQUE_POR_UMA_FRASE_LONGA_E_SECRETA_123',

    // Dados da barbearia
    'nome'       => 'Barbearia',
    'endereco'   => 'Rua Exemplo, 123 - Centro',
    'telefone'   => '(11) 99999-9999',
    'abertura'   => 540,    // 09:00 em minutos
    'fechamento' => 1140,   // 19:00 em minutos
    'passo'      => 30,     // intervalo entre horários (min)
    'dias_janela'=> 21,     // quantos dias à frente o cliente pode agendar
    'fuso'       => 'America/Sao_Paulo',
];
