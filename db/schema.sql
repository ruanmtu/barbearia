-- Banco de dados do sistema de agendamento da barbearia (MySQL 8+ / MariaDB 10.5+)
-- Rode este arquivo uma vez no phpMyAdmin do banco criado no hPanel.

CREATE TABLE IF NOT EXISTS barbeiros (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nome       VARCHAR(80)  NOT NULL,
  ativo      TINYINT(1)   NOT NULL DEFAULT 1,
  criado_em  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS servicos (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nome         VARCHAR(80)   NOT NULL,
  duracao_min  SMALLINT UNSIGNED NOT NULL,
  preco        DECIMAL(10,2) NOT NULL,
  ativo        TINYINT(1)    NOT NULL DEFAULT 1,
  criado_em    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (duracao_min > 0),
  CHECK (preco >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS agendamentos (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  barbeiro_id   INT UNSIGNED  NOT NULL,
  servico_id    INT UNSIGNED  NOT NULL,
  data          DATE          NOT NULL,
  inicio_min    SMALLINT UNSIGNED NOT NULL,   -- minutos desde 00:00 (ex.: 540 = 09:00)
  fim_min       SMALLINT UNSIGNED NOT NULL,
  cliente       VARCHAR(80)   NOT NULL,
  telefone      VARCHAR(20)   NULL,
  obs           TEXT          NULL,
  preco         DECIMAL(10,2) NOT NULL,       -- preço congelado no momento do agendamento
  status        ENUM('agendado','concluido','cancelado') NOT NULL DEFAULT 'agendado',
  criado_em     TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CHECK (fim_min > inicio_min),
  INDEX idx_barbeiro_data (barbeiro_id, data, status),
  INDEX idx_data (data),
  CONSTRAINT fk_ag_barbeiro FOREIGN KEY (barbeiro_id) REFERENCES barbeiros(id) ON DELETE RESTRICT,
  CONSTRAINT fk_ag_servico  FOREIGN KEY (servico_id)  REFERENCES servicos(id)  ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dados iniciais (opcional): pode apagar ou editar depois.
INSERT INTO barbeiros (nome) VALUES ('Carlos'), ('Rafael');
INSERT INTO servicos (nome, duracao_min, preco) VALUES
  ('Corte', 30, 40.00),
  ('Barba', 20, 25.00),
  ('Corte + Barba', 50, 60.00),
  ('Sobrancelha', 10, 15.00);

-- Login do barbeiro (área administrativa).
-- Se você já rodou o schema anterior, rode SOMENTE este bloco.
CREATE TABLE IF NOT EXISTS usuarios (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  usuario     VARCHAR(40)  NOT NULL UNIQUE,
  senha_hash  VARCHAR(255) NOT NULL,
  criado_em   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
