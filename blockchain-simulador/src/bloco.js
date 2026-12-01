// Bloco: um CABEÇALHO (o que entra no hash) + a lista de transações.
//
// Cabeçalho = versão | hash do bloco anterior | merkle root | timestamp | alvo | nonce
//
// Simplificação: no Bitcoin o cabeçalho tem 80 bytes em formato binário.
// Aqui ele é um texto com os campos separados por "|", para os alunos lerem.

const { sha256d, merkleRoot } = require('./cripto');
const { Transacao } = require('./transacao');

class Bloco {
  constructor(dados = {}) {
    Object.assign(
      this,
      {
        versao: 1,
        altura: 0,
        hashAnterior: '0'.repeat(64),
        merkleRoot: null,
        timestamp: Date.now(),
        alvo: null,
        nonce: 0,
        hash: null, // preenchido quando o bloco é minerado
        transacoes: [],
      },
      dados
    );
    this.transacoes = this.transacoes.map((t) => Transacao.deJSON(t));
    if (!this.merkleRoot) this.atualizarMerkle();
  }

  static deJSON(objeto) {
    return new Bloco(objeto);
  }

  calcularMerkle() {
    return merkleRoot(this.transacoes.map((t) => t.id));
  }

  atualizarMerkle() {
    this.merkleRoot = this.calcularMerkle();
  }

  // Tudo do cabeçalho, MENOS o nonce. O minerador só troca o nonce no final.
  prefixoDoCabecalho() {
    return [this.versao, this.hashAnterior, this.merkleRoot, this.timestamp, this.alvo].join('|') + '|';
  }

  cabecalho(nonce = this.nonce) {
    return this.prefixoDoCabecalho() + nonce;
  }

  calcularHash(nonce = this.nonce) {
    return sha256d(this.cabecalho(nonce));
  }

  copia() {
    return Bloco.deJSON(JSON.parse(JSON.stringify(this)));
  }
}

module.exports = { Bloco };
