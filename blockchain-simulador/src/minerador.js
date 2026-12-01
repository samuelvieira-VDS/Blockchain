// Minerador: monta o bloco e procura um nonce que faça o hash ficar <= alvo.

const { Bloco } = require('./bloco');
const { Transacao } = require('./transacao');
const { sha256d, hashAtendeAlvo } = require('./cripto');
const { subsidio } = require('./regras');

// ETAPA 1: monta o cabeçalho do bloco com nonce = 0.
// Pega as transações da mempool que pagam MAIS taxa e cria a coinbase
// pagando a si mesmo: subsídio + soma das taxas.
function montarBloco(no, carteiraDoMinerador, cfg, maxTransacoes = 10) {
  const altura = no.topo.altura + 1;
  const escolhidas = [...no.mempool].sort((a, b) => b.taxa - a.taxa).slice(0, maxTransacoes);
  const taxas = escolhidas.reduce((soma, t) => soma + t.taxa, 0);
  const coinbase = Transacao.coinbase(carteiraDoMinerador.endereco, subsidio(altura, cfg) + taxas, altura);
  return new Bloco({
    altura,
    hashAnterior: no.topo.hash,
    timestamp: Date.now(),
    alvo: cfg.alvo,
    nonce: 0,
    transacoes: [coinbase, ...escolhidas],
  });
}

// ETAPAS 2 e 3: o laço da mineração.
//   calcula o SHA-256 duplo do cabeçalho -> hash <= alvo?
//   Não: n = n + 1 e tenta de novo.   Sim: achou!
function minerar(bloco, { nonceMax = 0xffffffff, aoTentar, aoTrocarExtranonce } = {}) {
  const inicio = process.hrtime.bigint();
  let prefixo = bloco.prefixoDoCabecalho();
  let nonce = 0;
  let tentativas = 0;

  for (;;) {
    const hash = sha256d(prefixo + nonce);
    tentativas++;
    const achou = hashAtendeAlvo(hash, bloco.alvo);
    if (aoTentar) aoTentar({ nonce, hash, achou, tentativas });

    if (achou) {
      bloco.nonce = nonce;
      bloco.hash = hash;
      break;
    }

    if (nonce >= nonceMax) {
      // O nonce tem só 32 bits (~4,3 bilhões de valores). Quando acaba, o
      // minerador muda o "extranonce" dentro da coinbase: isso muda a Merkle
      // root, o cabeçalho fica novo e o nonce recomeça do zero.
      bloco.transacoes[0].extranonce++;
      bloco.atualizarMerkle();
      prefixo = bloco.prefixoDoCabecalho();
      nonce = 0;
      if (aoTrocarExtranonce) aoTrocarExtranonce(bloco.transacoes[0].extranonce, bloco.merkleRoot);
      continue;
    }

    nonce++; // Não: n = n + 1
  }

  const segundos = Math.max(Number(process.hrtime.bigint() - inicio) / 1e9, 1e-9);
  return { tentativas, segundos, hashrate: tentativas / segundos };
}

module.exports = { montarBloco, minerar };
