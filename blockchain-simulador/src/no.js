// Nó: um computador da rede com a SUA PRÓPRIA cópia da blockchain.
// Ele confere tudo sozinho, sem confiar em ninguém: transações e blocos.

const { Bloco } = require('./bloco');
const { Transacao } = require('./transacao');
const { hashAtendeAlvo, contarZeros } = require('./cripto');
const { subsidio, formatarBTC } = require('./regras');
const { nomeDe } = require('./carteira');

function aplicarTransacao(saldos, tx) {
  if (!tx.coinbase && tx.de) saldos.set(tx.de, (saldos.get(tx.de) || 0) - tx.valor - tx.taxa);
  if (tx.para) saldos.set(tx.para, (saldos.get(tx.para) || 0) + tx.valor);
}

function calcularSaldos(cadeia) {
  const saldos = new Map();
  for (const bloco of cadeia) for (const tx of bloco.transacoes) aplicarTransacao(saldos, tx);
  return saldos;
}

class No {
  constructor(nome, genesis, cfg) {
    this.nome = nome;
    this.cfg = cfg;
    this.cadeia = [genesis.copia()];
    this.mempool = []; // transações esperando para entrar num bloco
  }

  get topo() {
    return this.cadeia[this.cadeia.length - 1];
  }

  saldos() {
    return calcularSaldos(this.cadeia);
  }

  // ---------- TRANSAÇÕES ----------
  receberTransacao(dados) {
    const tx = Transacao.deJSON(dados);
    const recusar = (motivo) => ({ ok: false, motivo });

    if (tx.coinbase) return recusar('coinbase só pode existir dentro de um bloco');
    if (!Number.isInteger(tx.valor) || tx.valor <= 0 || !Number.isInteger(tx.taxa) || tx.taxa < 0) {
      return recusar('valor ou taxa inválidos');
    }
    if (!tx.chaveCorrespondeAoEndereco()) {
      return recusar('a chave pública não gera o endereço de origem (não é o dono)');
    }
    if (!tx.assinaturaValida()) return recusar('assinatura inválida');

    const id = tx.id;
    const jaVisto =
      this.mempool.some((t) => t.id === id) || this.cadeia.some((b) => b.transacoes.some((t) => t.id === id));
    if (jaVisto) return recusar('transação repetida');

    const pendente = this.mempool
      .filter((t) => t.de === tx.de)
      .reduce((soma, t) => soma + t.valor + t.taxa, 0);
    const disponivel = (this.saldos().get(tx.de) || 0) - pendente;
    if (disponivel < tx.valor + tx.taxa) {
      return recusar(
        `saldo insuficiente: ${nomeDe(tx.de)} tem ${formatarBTC(disponivel)} e tenta gastar ${formatarBTC(tx.valor + tx.taxa)}`
      );
    }

    this.mempool.push(tx);
    return { ok: true };
  }

  // ---------- BLOCOS ----------
  // Confere um bloco contra uma cadeia (por padrão, a cópia deste nó).
  // Devolve a lista de verificações, cada uma com ok = true/false.
  validarBloco(bloco, base = this.cadeia) {
    const verificacoes = [];
    const conferir = (nome, ok, detalhe = '') => verificacoes.push({ nome, ok: !!ok, detalhe });
    const anterior = base[base.length - 1];
    const hashCalculado = bloco.calcularHash();

    conferir(
      'O hash informado é mesmo o SHA-256 duplo do cabeçalho',
      hashCalculado === bloco.hash,
      hashCalculado === bloco.hash ? '' : `o cabeçalho dá ${hashCalculado.slice(0, 16)}…`
    );
    conferir('Proof of Work: hash ≤ alvo', hashAtendeAlvo(hashCalculado, bloco.alvo), `${contarZeros(hashCalculado)} zeros à esquerda`);
    conferir('O alvo é o exigido pela rede', bloco.alvo === this.cfg.alvo);
    conferir(
      `Aponta para o bloco #${anterior.altura} (hash anterior confere)`,
      bloco.hashAnterior === anterior.calcularHash() && bloco.altura === anterior.altura + 1
    );
    conferir('A Merkle root resume exatamente estas transações', bloco.calcularMerkle() === bloco.merkleRoot);

    const [coinbase, ...demais] = bloco.transacoes;
    conferir(
      'A 1ª transação é a coinbase (e só ela)',
      coinbase && coinbase.coinbase && coinbase.altura === bloco.altura && demais.every((t) => !t.coinbase)
    );

    const invalidas = demais.filter((t) => !t.assinaturaValida());
    conferir(
      'Todas as assinaturas são válidas',
      invalidas.length === 0,
      invalidas.length ? `inválida: ${invalidas.map((t) => t.descrever()).join('; ')}` : `${demais.length} transação(ões) conferida(s)`
    );

    const saldos = calcularSaldos(base);
    let saldoOk = true;
    for (const tx of demais) {
      const valoresOk = Number.isInteger(tx.valor) && tx.valor > 0 && Number.isInteger(tx.taxa) && tx.taxa >= 0;
      if (!valoresOk || (saldos.get(tx.de) || 0) < tx.valor + tx.taxa) saldoOk = false;
      aplicarTransacao(saldos, tx);
    }
    conferir('Ninguém gasta mais do que tem', saldoOk);

    const idsAntigos = new Set(base.flatMap((b) => b.transacoes.map((t) => t.id)));
    const idsNovos = bloco.transacoes.map((t) => t.id);
    conferir(
      'Nenhuma transação repetida',
      idsNovos.every((id) => !idsAntigos.has(id)) && new Set(idsNovos).size === idsNovos.length
    );

    const taxas = demais.reduce((soma, t) => soma + t.taxa, 0);
    const maximo = subsidio(bloco.altura, this.cfg) + taxas;
    conferir(
      'Recompensa ≤ subsídio + taxas',
      coinbase && coinbase.valor <= maximo,
      coinbase ? `${formatarBTC(coinbase.valor)} (máximo permitido: ${formatarBTC(maximo)})` : ''
    );

    return verificacoes;
  }

  receberBloco(dados) {
    const bloco = Bloco.deJSON(dados);
    const verificacoes = this.validarBloco(bloco);
    const ok = verificacoes.every((v) => v.ok);
    if (ok) {
      this.cadeia.push(bloco);
      const incluidas = new Set(bloco.transacoes.map((t) => t.id));
      this.mempool = this.mempool.filter((t) => !incluidas.has(t.id));
    }
    return { ok, verificacoes };
  }

  // Confere a cadeia inteira, bloco por bloco, desde o gênese.
  verificarCadeia(cadeia = this.cadeia) {
    const problemas = [];
    for (let i = 1; i < cadeia.length; i++) {
      for (const v of this.validarBloco(cadeia[i], cadeia.slice(0, i))) {
        if (!v.ok) problemas.push({ altura: cadeia[i].altura, ...v });
      }
    }
    return problemas;
  }
}

module.exports = { No, calcularSaldos };
