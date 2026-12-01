// Monta o "mundo" da simulação: carteiras, bloco gênese, nós e rede.

const { Carteira } = require('./carteira');
const { Transacao } = require('./transacao');
const { Bloco } = require('./bloco');
const { No } = require('./no');
const { Rede } = require('./rede');
const { montarBloco, minerar } = require('./minerador');

function criarAmbiente(cfg) {
  const mineradores = Array.from({ length: 5 }, (_, i) => new Carteira(`Minerador ${i + 1}`));
  const [minerador, minerador2, minerador3, minerador4, minerador5] = mineradores;
  const carteiras = {
    minerador,
    minerador2,
    minerador3,
    minerador4,
    minerador5,
    ana: new Carteira('Ana'),
    bia: new Carteira('Bia'),
    carlos: new Carteira('Carlos'),
    diana: new Carteira('Diana'),
    eduardo: new Carteira('Eduardo'),
  };

  // Bloco gênese: o primeiro da cadeia, igual para todos os nós.
  const genesis = new Bloco({
    altura: 0,
    timestamp: Date.now(),
    alvo: cfg.alvo,
    transacoes: [Transacao.coinbase(null, 0, 0, 'IFTM - aula de blockchain')],
  });
  minerar(genesis);

  const nos = cfg.nomesNos.map((nome) => new No(nome, genesis, cfg));
  return { carteiras, mineradores, genesis, nos, rede: new Rede(nos) };
}

// Minera um bloco sem mostrar as etapas e transmite para a rede.
function minerarEmSilencio(ambiente, carteira, cfg) {
  const bloco = montarBloco(ambiente.nos[0], carteira, cfg);
  minerar(bloco, { nonceMax: cfg.nonceMax });
  const resultados = ambiente.rede.transmitirBloco(bloco);
  return { bloco, resultados };
}

module.exports = { criarAmbiente, minerarEmSilencio };
