// Lê as opções da linha de comando, ex.: node simulacao.js --zeros=5 --pausa

const { alvoComZeros } = require('./cripto');
const { btc } = require('./regras');

function inteiro(valor, padrao, minimo, maximo) {
  const n = parseInt(valor, 10);
  if (Number.isNaN(n)) return padrao;
  return Math.min(Math.max(n, minimo), maximo);
}

function lerConfig(argv = process.argv.slice(2)) {
  const op = {};
  for (const arg of argv) {
    const m = arg.match(/^--([^=]+)(?:=(.*))?$/);
    if (m) op[m[1]] = m[2] === undefined ? true : m[2];
  }

  const zeros = inteiro(op.zeros, 4, 1, 8);
  return {
    ajuda: !!(op.ajuda || op.help),
    zeros, // dificuldade: quantos zeros hexadecimais o alvo exige
    alvo: alvoComZeros(zeros),
    blocos: inteiro(op.blocos, 5, 1, 50), // quantos blocos minerar
    pausa: !!op.pausa, // espera Enter entre as etapas
    detalhe: inteiro(op.detalhe, 8, 0, 1000), // quantas tentativas mostrar uma a uma
    nonceMax: inteiro(op['nonce-max'], 0xffffffff, 10, 0xffffffff), // limite do nonce (32 bits)
    subsidioInicial: btc(50), // como no Bitcoin em 2009
    intervaloHalving: inteiro(op.halving, 4, 1, 1_000_000), // no Bitcoin real: 210.000
    nomesNos: ['Nó Uberaba', 'Nó Uberlândia', 'Nó Paracatu', 'Nó Patrocínio'],
  };
}

const AJUDA = `
Simulador de blockchain e mineração (Proof of Work)

  node simulacao.js [opções]     simulação passo a passo
  node fraude.js [opções]        tentativas de fraude sendo barradas

Opções:
  --zeros=N       dificuldade: zeros hexadecimais exigidos (padrão 4; 1 a 8)
  --blocos=N      quantos blocos minerar (padrão 5)
  --pausa         espera Enter entre as etapas (bom para projetar na aula)
  --detalhe=N     quantas tentativas mostrar uma a uma (padrão 8)
  --halving=N     de quantos em quantos blocos a recompensa cai pela metade (padrão 4)
  --nonce-max=N   limite do nonce, para ver o extranonce em ação (padrão 4294967295)
`;

module.exports = { lerConfig, AJUDA };
