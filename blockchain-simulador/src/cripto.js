// Funções criptográficas usadas pela simulação.
// Tudo vem do módulo "crypto", que já vem com o Node.js (nada para instalar).

const crypto = require('crypto');

// SHA-256 simples: recebe bytes, devolve bytes (32 bytes = 256 bits).
function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest();
}

// SHA-256 DUPLO (SHA-256d), como no Bitcoin: aplica o SHA-256 duas vezes.
// Devolve o hash em hexadecimal: 64 dígitos (cada dígito hex = 4 bits).
function sha256d(dados) {
  const buffer = Buffer.isBuffer(dados) ? dados : Buffer.from(String(dados), 'utf8');
  return sha256(sha256(buffer)).toString('hex');
}

// Raiz de Merkle: um único hash que resume todas as transações do bloco.
// As transações são combinadas de duas em duas até sobrar um hash só.
// Se a quantidade for ímpar, o último hash é duplicado (regra do Bitcoin).
function merkleRoot(idsDasTransacoes) {
  if (idsDasTransacoes.length === 0) return '0'.repeat(64);
  let nivel = idsDasTransacoes.slice();
  while (nivel.length > 1) {
    if (nivel.length % 2 === 1) nivel.push(nivel[nivel.length - 1]);
    const proximo = [];
    for (let i = 0; i < nivel.length; i += 2) {
      proximo.push(sha256d(Buffer.from(nivel[i] + nivel[i + 1], 'hex')));
    }
    nivel = proximo;
  }
  return nivel[0];
}

// Monta o ALVO a partir de uma quantidade de zeros hexadecimais.
// Ex.: 4 zeros -> alvo = 0000ffff...ffff (todo hash menor ou igual a ele vale).
function alvoComZeros(zeros) {
  return (16n ** BigInt(64 - zeros) - 1n).toString(16).padStart(64, '0');
}

// A REGRA REAL do Proof of Work: o hash, lido como NÚMERO, precisa ser <= alvo.
// BigInt('0x...') converte o texto hexadecimal em um número inteiro gigante.
function hashAtendeAlvo(hash, alvo) {
  return BigInt('0x' + hash) <= BigInt('0x' + alvo);
}

// Quantos zeros o hash tem à esquerda (só para exibir; a regra é a de cima).
function contarZeros(hash) {
  return hash.length - hash.replace(/^0+/, '').length;
}

module.exports = { sha256, sha256d, merkleRoot, alvoComZeros, hashAtendeAlvo, contarZeros };
