// Transação: quem paga, quem recebe, quanto, a taxa e a assinatura.
//
// Simplificação didática: usamos um modelo de SALDOS (como uma conta bancária).
// O Bitcoin real usa UTXOs: cada transação gasta "notas" recebidas antes e
// devolve o troco para um endereço do próprio pagador.

const { sha256d } = require('./cripto');
const { enderecoDe, verificarAssinatura, nomeDe } = require('./carteira');
const { formatarBTC } = require('./regras');

let sequencia = 0; // diferencia duas transações iguais criadas no mesmo instante

class Transacao {
  constructor(dados = {}) {
    Object.assign(
      this,
      {
        coinbase: false,
        de: null,
        chavePublica: null,
        para: null,
        valor: 0, // em satoshis
        taxa: 0, // em satoshis
        timestamp: 0,
        seq: 0,
        assinatura: null,
        altura: null, // só na coinbase
        extranonce: 0, // só na coinbase
        mensagem: null, // só na coinbase
      },
      dados
    );
  }

  static deJSON(objeto) {
    return objeto instanceof Transacao ? objeto : new Transacao(objeto);
  }

  // Cria e ASSINA uma transação com a chave privada da carteira.
  static criar(carteira, paraEndereco, valor, taxa) {
    const tx = new Transacao({
      de: carteira.endereco,
      chavePublica: carteira.chavePublica,
      para: paraEndereco,
      valor,
      taxa,
      timestamp: Date.now(),
      seq: ++sequencia,
    });
    tx.assinatura = carteira.assinar(tx.dadosParaAssinar());
    return tx;
  }

  // Coinbase: a primeira transação do bloco, que paga o minerador.
  // Não tem pagador nem assinatura: as moedas novas nascem aqui.
  static coinbase(paraEndereco, valor, altura, mensagem = null) {
    return new Transacao({ coinbase: true, para: paraEndereco, valor, altura, mensagem });
  }

  // O que a assinatura protege. Mudou qualquer campo, a assinatura deixa de valer.
  dadosParaAssinar() {
    return JSON.stringify({
      de: this.de,
      para: this.para,
      valor: this.valor,
      taxa: this.taxa,
      timestamp: this.timestamp,
      seq: this.seq,
    });
  }

  // ID da transação (txid) = hash de todo o conteúdo.
  get id() {
    return sha256d(
      JSON.stringify({
        coinbase: this.coinbase,
        de: this.de,
        chavePublica: this.chavePublica,
        para: this.para,
        valor: this.valor,
        taxa: this.taxa,
        timestamp: this.timestamp,
        seq: this.seq,
        assinatura: this.assinatura,
        altura: this.altura,
        extranonce: this.extranonce,
        mensagem: this.mensagem,
      })
    );
  }

  chaveCorrespondeAoEndereco() {
    return !!this.chavePublica && enderecoDe(this.chavePublica) === this.de;
  }

  assinaturaValida() {
    if (this.coinbase) return true; // a coinbase é conferida pelas regras do bloco
    if (!this.assinatura || !this.chaveCorrespondeAoEndereco()) return false;
    return verificarAssinatura(this.chavePublica, this.dadosParaAssinar(), this.assinatura);
  }

  descrever() {
    if (this.coinbase) {
      if (this.mensagem) return `coinbase (mensagem: "${this.mensagem}")`;
      return `coinbase → ${nomeDe(this.para)}: ${formatarBTC(this.valor)}`;
    }
    return `${nomeDe(this.de)} → ${nomeDe(this.para)}: ${formatarBTC(this.valor)} (taxa ${formatarBTC(this.taxa)})`;
  }
}

module.exports = { Transacao };
