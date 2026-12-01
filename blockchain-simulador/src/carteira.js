// Carteira: um par de chaves (privada e pública) e um endereço.
//
//   chave privada  --gera-->  chave pública  --hash-->  endereço
//
// O caminho só funciona nesse sentido: do endereço não se descobre a chave
// pública, e da chave pública não se descobre a privada.

const crypto = require('crypto');
const { sha256d } = require('./cripto');

// Guarda o nome de cada endereço, só para deixar a saída legível.
const nomesPorEndereco = new Map();

function enderecoDe(chavePublicaHex) {
  // Simplificação: no Bitcoin o endereço usa SHA-256 + RIPEMD-160 e a
  // codificação bech32 ("bc1..."). Aqui usamos SHA-256d e o prefixo "sim1".
  return 'sim1' + sha256d(Buffer.from(chavePublicaHex, 'hex')).slice(0, 38);
}

function verificarAssinatura(chavePublicaHex, dados, assinaturaHex) {
  try {
    const chave = crypto.createPublicKey({
      key: Buffer.from(chavePublicaHex, 'hex'),
      format: 'der',
      type: 'spki',
    });
    return crypto.verify('sha256', Buffer.from(dados), chave, Buffer.from(assinaturaHex, 'hex'));
  } catch {
    return false;
  }
}

function nomeDe(endereco) {
  if (!endereco) return '(ninguém)';
  return nomesPorEndereco.get(endereco) || endereco.slice(0, 12) + '…';
}

class Carteira {
  constructor(nome) {
    this.nome = nome;
    // Mesma curva elíptica do Bitcoin: secp256k1.
    const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'secp256k1' });
    this.chavePrivada = privateKey; // SECRETA: nunca sai da carteira
    this.chavePublica = publicKey.export({ type: 'spki', format: 'der' }).toString('hex');
    this.endereco = enderecoDe(this.chavePublica);
    nomesPorEndereco.set(this.endereco, nome);
  }

  // Assinar = provar que é o dono, usando a chave privada, sem revelá-la.
  assinar(dados) {
    return crypto.sign('sha256', Buffer.from(dados), this.chavePrivada).toString('hex');
  }
}

module.exports = { Carteira, enderecoDe, verificarAssinatura, nomeDe };
