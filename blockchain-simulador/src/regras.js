// Regras de consenso da nossa rede e funções de formatação.

// Valores são guardados em SATOSHIS (inteiros), como no Bitcoin:
// 1 BTC = 100.000.000 satoshis. Assim evitamos erros de arredondamento.
const SATOSHIS_POR_BTC = 100_000_000;

function btc(valorEmBtc) {
  return Math.round(valorEmBtc * SATOSHIS_POR_BTC);
}

// Subsídio do bloco: começa em cfg.subsidioInicial e cai pela metade
// a cada cfg.intervaloHalving blocos (no Bitcoin real: a cada 210.000 blocos).
function subsidio(altura, cfg) {
  const halvings = Math.floor(altura / cfg.intervaloHalving);
  if (halvings >= 64) return 0;
  return Math.floor(cfg.subsidioInicial / 2 ** halvings);
}

function formatarBTC(satoshis) {
  const texto = (satoshis / SATOSHIS_POR_BTC).toLocaleString('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 8,
  });
  return `${texto} BTC`;
}

function formatarHashrate(hashesPorSegundo) {
  const unidades = ['H/s', 'kH/s', 'MH/s', 'GH/s'];
  let valor = hashesPorSegundo;
  let i = 0;
  while (valor >= 1000 && i < unidades.length - 1) {
    valor /= 1000;
    i++;
  }
  return `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${unidades[i]}`;
}

module.exports = { SATOSHIS_POR_BTC, btc, subsidio, formatarBTC, formatarHashrate };
