#!/usr/bin/env node
// SIMULAÇÃO PASSO A PASSO DA MINERAÇÃO (Proof of Work)
//
// Segue as etapas do fluxograma da aula:
//   1. Cabeçalho do bloco (com nonce = n)
//   2. SHA-256 duplo: gera hash de 64 dígitos
//   3. hash ≤ alvo?   Não: n = n + 1 e tenta de novo   |   Sim: segue
//   4. Transmite o bloco para toda a rede
//   5. Nós validam o hash e as transações
//   6. Bloco aceito + recompensa (coinbase)
//
// Uso: node simulacao.js [--zeros=4] [--blocos=5] [--pausa]   (ou: npm start)

const { lerConfig, AJUDA } = require('./src/config');
const { criarAmbiente } = require('./src/cenario');
const { montarBloco, minerar } = require('./src/minerador');
const { Transacao } = require('./src/transacao');
const { sha256 } = require('./src/cripto');
const { btc, formatarBTC, formatarHashrate, subsidio } = require('./src/regras');
const { nomeDe } = require('./src/carteira');
const { c, titulo, etapa, campo, destacarZeros, ok, erro, pausa } = require('./src/tela');

const cfg = lerConfig();
if (cfg.ajuda) {
  console.log(AJUDA);
  process.exit(0);
}

function abreviar(hash) {
  return hash.slice(0, 12) + '…' + hash.slice(-6);
}

// Cria uma transação, transmite para a rede e mostra quem aceitou.
function enviar(ambiente, deCarteira, paraCarteira, valor, taxa) {
  const tx = Transacao.criar(deCarteira, paraCarteira.endereco, valor, taxa);
  const resultados = ambiente.rede.transmitirTransacao(tx);
  const aceitos = resultados.filter((r) => r.ok).length;
  const texto = `${tx.descrever()}  ${c.cinza(`(assinada por ${deCarteira.nome}; aceita por ${aceitos}/${resultados.length} nós)`)}`;
  if (aceitos === resultados.length) ok(texto);
  else erro(`${texto} ${c.vermelho(resultados.find((r) => !r.ok).motivo)}`);
}

// Transações que acontecem antes de cada bloco (a história da aula).
function transacoesAntesDoBloco(ambiente, altura) {
  const { minerador, minerador3, ana, bia, carlos, diana, eduardo } = ambiente.carteiras;
  const saldos = ambiente.nos[0].saldos();
  const saldo = (carteira) => saldos.get(carteira.endereco) || 0;

  const plano = [];
  if (altura === 2) {
    plano.push([minerador, ana, btc(10), btc(0.001)]);
    plano.push([minerador, bia, btc(5), btc(0.0005)]);
  } else if (altura === 3) {
    plano.push([ana, bia, btc(2), btc(0.0002)]);
    plano.push([bia, ana, btc(0.5), btc(0.0001)]);
  } else if (altura > 3) {
    if (altura === 4) {
      for (const destino of [carlos, diana, eduardo]) {
        plano.push([minerador3, destino, btc(1), btc(0.0001)]);
      }
    }
    const [de, para] = altura % 2 === 0 ? [ana, bia] : [bia, ana];
    if (saldo(de) > btc(0.2)) plano.push([de, para, btc(0.1), btc(0.0001)]);
  }

  if (plano.length === 0) return;
  console.log(`\n${c.azul(c.negrito('Novas transações transmitidas para a rede (vão para a mempool):'))}`);
  for (const [de, para, valor, taxa] of plano) enviar(ambiente, de, para, valor, taxa);
}

async function minerarBlocoComEtapas(ambiente) {
  const no = ambiente.nos[0];
  const minerador = ambiente.mineradores[no.topo.altura % ambiente.mineradores.length];
  const bloco = montarBloco(no, minerador, cfg);

  titulo(`BLOCO #${bloco.altura} · ${minerador.nome}`);

  // ---------------------------------------------------------------- ETAPA 1
  etapa(1, 'Cabeçalho do bloco (com nonce = n)');
  console.log(c.cinza('  O minerador pega as transações da mempool e monta o cabeçalho:\n'));
  campo('versão', bloco.versao);
  campo('hash anterior', bloco.hashAnterior + c.cinza(`  ← bloco #${no.topo.altura}`));
  campo('merkle root', bloco.merkleRoot + c.cinza(`  ← resume ${bloco.transacoes.length} transação(ões)`));
  campo('timestamp', `${bloco.timestamp} ${c.cinza('(' + new Date(bloco.timestamp).toLocaleString('pt-BR') + ')')}`);
  campo('alvo', bloco.alvo);
  campo('nonce', c.laranja('n = 0') + c.cinza('  ← a única coisa que o minerador vai trocar'));
  console.log(c.cinza('\n  Transações dentro do bloco:'));
  bloco.transacoes.forEach((tx, i) => console.log(`   ${c.cinza(String(i + 1) + '.')} ${tx.descrever()}`));
  await pausa(cfg.pausa);

  // ---------------------------------------------------------------- ETAPA 2
  etapa(2, 'SHA-256 duplo: gera hash de 64 dígitos');
  const cabecalho0 = bloco.cabecalho(0);
  const primeiro = sha256(Buffer.from(cabecalho0)).toString('hex');
  const segundo = bloco.calcularHash(0);
  const resumido = cabecalho0.split('|').map((p) => (p.length > 16 ? p.slice(0, 8) + '…' : p)).join('|');
  campo('cabeçalho (n=0)', resumido + c.cinza('  ← versão|anterior|merkle|timestamp|alvo|nonce'));
  campo('1º SHA-256', primeiro);
  campo('2º SHA-256', segundo + c.cinza('  ← este é o hash do bloco'));
  console.log(c.cinza(`\n  64 dígitos hexadecimais = 256 bits. Mudou o nonce, o hash muda inteiro.`));
  await pausa(cfg.pausa);

  // ---------------------------------------------------------------- ETAPA 3
  etapa(3, 'hash ≤ alvo?');
  campo('alvo', destacarZeros(bloco.alvo));
  console.log(c.cinza(`  O hash, lido como número, precisa ser menor ou igual ao alvo`));
  console.log(c.cinza(`  (na prática: começar com pelo menos ${cfg.zeros} zeros). Chance por tentativa: 1 em ${(16 ** cfg.zeros).toLocaleString('pt-BR')}.\n`));

  const ultimaLinha = { tempo: 0 };
  const resultado = minerar(bloco, {
    nonceMax: cfg.nonceMax,
    aoTentar: ({ nonce, hash, achou, tentativas }) => {
      if (tentativas <= cfg.detalhe && !achou) {
        console.log(`  n = ${String(nonce).padEnd(10)} ${hash}  ${c.vermelho('✗ Não: n = n + 1')}`);
        if (tentativas === cfg.detalhe) console.log(c.cinza('  … tentando de novo, e de novo, e de novo …'));
      } else if (!achou && process.stdout.isTTY && tentativas % 20000 === 0) {
        const agora = Date.now();
        if (agora - ultimaLinha.tempo > 100) {
          ultimaLinha.tempo = agora;
          process.stdout.write(`\r  ${c.cinza(`tentativas: ${tentativas.toLocaleString('pt-BR')}  |  n = ${nonce}  |  último hash: ${hash.slice(0, 16)}…`)}   `);
        }
      }
      if (achou) {
        if (process.stdout.isTTY) process.stdout.write('\r' + ' '.repeat(100) + '\r');
        console.log(`  n = ${String(nonce).padEnd(10)} ${destacarZeros(hash)}  ${c.verde(c.negrito('✓ Sim!'))}`);
      }
    },
    aoTrocarExtranonce: (extranonce, merkle) => {
      if (process.stdout.isTTY) process.stdout.write('\r' + ' '.repeat(100) + '\r');
      console.log(c.amarelo(`  ⟳ nonce esgotado (limite ${cfg.nonceMax}): extranonce = ${extranonce}, nova merkle root ${abreviar(merkle)}, n volta a 0`));
    },
  });

  console.log(`\n  ${c.negrito('Proof of Work resolvido!')}`);
  campo('nonce vencedor', c.laranja(bloco.nonce));
  campo('tentativas', resultado.tentativas.toLocaleString('pt-BR'));
  campo('tempo', `${resultado.segundos.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} s`);
  campo('velocidade', `${formatarHashrate(resultado.hashrate)} ${c.cinza('(compare: rede Bitcoin ≈ 600 EH/s = 600.000.000.000.000.000.000 H/s)')}`);
  await pausa(cfg.pausa);

  // ---------------------------------------------------------------- ETAPA 4
  etapa(4, 'Transmite o bloco para toda a rede');
  console.log(c.cinza(`  O bloco é enviado para ${ambiente.nos.length} nós. Cada um recebe a sua cópia e confere tudo sozinho.`));
  const resultados = ambiente.rede.transmitirBloco(bloco);
  await pausa(cfg.pausa);

  // ---------------------------------------------------------------- ETAPA 5
  etapa(5, 'Nós validam o hash e as transações');
  const [primeiroNo, ...outros] = resultados;
  console.log(`  ${c.negrito(primeiroNo.no.nome)} confere (cada verificação é rápida: achar é difícil, conferir é fácil):`);
  for (const v of primeiroNo.verificacoes) {
    const detalhe = v.detalhe ? c.cinza(` — ${v.detalhe}`) : '';
    if (v.ok) ok(v.nome + detalhe);
    else erro(v.nome + detalhe);
  }
  for (const r of outros) {
    const passou = r.verificacoes.filter((v) => v.ok).length;
    const texto = `${c.negrito(r.no.nome)}: ${passou}/${r.verificacoes.length} verificações`;
    console.log(`  ${r.ok ? c.verde('✓') : c.vermelho('✗')} ${texto}`);
  }
  await pausa(cfg.pausa);

  // ---------------------------------------------------------------- ETAPA 6
  const aceitos = resultados.filter((r) => r.ok).length;
  etapa(6, 'Bloco aceito + recompensa (coinbase)');
  if (aceitos !== resultados.length) {
    erro(`Só ${aceitos} de ${resultados.length} nós aceitaram o bloco.`);
    return;
  }
  ok(`Bloco #${bloco.altura} aceito por todos os ${aceitos} nós e adicionado à cadeia.`);
  const coinbase = bloco.transacoes[0];
  const taxas = coinbase.valor - subsidio(bloco.altura, cfg);
  console.log(
    `  ${c.laranja('Recompensa')} para ${nomeDe(coinbase.para)}: ${c.negrito(formatarBTC(coinbase.valor))} ` +
      c.cinza(`= ${formatarBTC(subsidio(bloco.altura, cfg))} de subsídio + ${formatarBTC(taxas)} de taxas`)
  );
  if (bloco.altura % cfg.intervaloHalving === 0) {
    console.log(c.amarelo(`  ★ HALVING! A partir deste bloco o subsídio caiu pela metade (a cada ${cfg.intervaloHalving} blocos nesta simulação; no Bitcoin, a cada 210.000).`));
  }
  mostrarSaldos(ambiente);
  await pausa(cfg.pausa);
}

function mostrarSaldos(ambiente) {
  const saldos = ambiente.nos[0].saldos();
  console.log(c.cinza('\n  Saldos segundo a blockchain:'));
  for (const carteira of Object.values(ambiente.carteiras)) {
    console.log(`   ${carteira.nome.padEnd(10)} ${formatarBTC(saldos.get(carteira.endereco) || 0)}`);
  }
}

function mostrarCadeia(ambiente) {
  titulo('A BLOCKCHAIN FINAL (cópia do ' + ambiente.nos[0].nome + ')');
  for (const bloco of ambiente.nos[0].cadeia) {
    const anterior = bloco.altura === 0 ? c.cinza('(gênese)') : `anterior ${abreviar(bloco.hashAnterior)}`;
    console.log(`  #${String(bloco.altura).padEnd(3)} hash ${destacarZeros(abreviar(bloco.hash))}  ${anterior}  ${c.cinza(`nonce ${bloco.nonce}, ${bloco.transacoes.length} tx`)}`);
  }
  const iguais = ambiente.nos.every((no) => no.topo.hash === ambiente.nos[0].topo.hash);
  console.log(`\n  ${iguais ? c.verde('✓') : c.vermelho('✗')} Todos os nós têm a mesma cadeia: ${iguais ? 'sim' : 'não'}`);
  console.log(c.cinza('  Cada bloco guarda o hash do anterior: mudar um bloco antigo quebra todos os seguintes.'));
  console.log(c.cinza('  Para ver isso acontecer: node fraude.js'));
}

async function principal() {
  titulo('SIMULADOR DE BLOCKCHAIN · Mineração com Proof of Work');
  console.log(`  Dificuldade: ${c.laranja(cfg.zeros + ' zeros')}  |  Blocos: ${cfg.blocos}  |  Nós: ${cfg.nomesNos.join(', ')}`);
  console.log(c.cinza('  Criando carteiras (pares de chaves secp256k1) e o bloco gênese…'));

  const ambiente = criarAmbiente(cfg);
  campo('mineradores', ambiente.mineradores.length);
  campo('carteiras', Object.keys(ambiente.carteiras).length);
  for (const carteira of Object.values(ambiente.carteiras)) campo(carteira.nome, carteira.endereco);
  campo('gênese', destacarZeros(ambiente.genesis.hash));
  await pausa(cfg.pausa);

  for (let i = 0; i < cfg.blocos; i++) {
    transacoesAntesDoBloco(ambiente, ambiente.nos[0].topo.altura + 1);
    await minerarBlocoComEtapas(ambiente);
  }
  mostrarCadeia(ambiente);
}

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
