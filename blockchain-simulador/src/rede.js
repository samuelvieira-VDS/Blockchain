// Rede: liga os nós. "Transmitir" = mandar uma cópia para cada nó.
// Usamos JSON para simular o envio pela internet: cada nó recebe a SUA cópia,
// e mexer na cópia de um nó não altera a dos outros.

class Rede {
  constructor(nos) {
    this.nos = nos;
  }

  transmitirTransacao(tx) {
    const pacote = JSON.stringify(tx);
    return this.nos.map((no) => ({ no, ...no.receberTransacao(JSON.parse(pacote)) }));
  }

  transmitirBloco(bloco) {
    const pacote = JSON.stringify(bloco);
    return this.nos.map((no) => ({ no, ...no.receberBloco(JSON.parse(pacote)) }));
  }
}

module.exports = { Rede };
