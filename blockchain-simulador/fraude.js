#!/usr/bin/env node
// TENTATIVAS DE FRAUDE: o que a rede faz quando alguém tenta trapacear.
//
//   1. Gastar moedas de outra pessoa
//   2. Gastar mais do que tem
//   3. Minerador ganancioso (recompensa maior que a permitida)
//   4. Bloco sem Proof of Work / com hash falso
//   5. Reescrever o passado
//
// Uso: node fraude.js [--zeros=4] [--pausa]   (ou: npm run fraude)

const { lerConfig, AJUDA } = require('./src/config');
const { criarAmbiente, minerarEmSilencio } = require('./src/cenario');
const { montarBloco, minerar } = require('./src/minerador');
const { Transacao } = require('./src/transacao');
const { hashAtendeAlvo } = require('./src/cripto');
const { btc, formatarBTC } = require('./src/regras');
const { c, titulo, campo, destacarZeros, ok, erro, pausa } = require('./src/tela');

const cfg = lerConfig();
if (cfg.ajuda) {
  console.log(AJUDA);
  process.exit(0);
}

function mostrarTransmissaoDeTransacao(resultados) {
  for (const r of resultados) {
    if (r.ok) ok(`${r.no.nome}: aceitou`);
    else erro(`${r.no.nome}: ${c.vermelho('recusou')} — ${r.motivo}`);
  }
}

function mostrarTransmissaoDeBloco(resultados) {
  const [primeiro, ...outros] = resultados;
  console.log(`  ${c.negrito(primeiro.no.nome)} confere:`);
  for (const v of primeiro.verificacoes) {
    const detalhe = v.detalhe ? c.cinza(` — ${v.detalhe}`) : '';
    if (v.ok) ok(v.nome + detalhe);
    else erro(c.vermelho(v.nome) + detalhe);
  }
  for (const r of outros) {
    console.log(`  ${r.ok ? c.verde('✓ aceitou') : c.vermelho('✗ recusou')}  ${r.no.nome}`);
  }
}

function mostrarProblemas(problemas) {
  if (problemas.length === 0) {
    ok('Nenhum problema encontrado: a cadeia é coerente internamente.');
    return;
  }
  for (const p of problemas) {
    erro(`bloco #${p.altura}: ${c.vermelho(p.nome)}${p.detalhe ? c.cinza(' — ' + p.detalhe) : ''}`);
  }
}

async function principal() {
  titulo('TENTATIVAS DE FRAUDE · Preparando o cenário');
  const ambiente = criarAmbiente(cfg);
  const { minerador, ana, bia } = ambiente.carteiras;
  const { rede, nos } = ambiente;

  // Cenário: bloco 1 paga o minerador; ele paga a Ana; a Ana paga a Bia.
  minerarEmSilencio(ambiente, minerador, cfg);
  rede.transmitirTransacao(Transacao.criar(minerador, ana.endereco, btc(10), btc(0.001)));
  minerarEmSilencio(ambiente, minerador, cfg);
  rede.transmitirTransacao(Transacao.criar(ana, bia.endereco, btc(2), btc(0.0002)));
  minerarEmSilencio(ambiente, minerador, cfg);

  const saldos = nos[0].saldos();
  console.log(c.cinza(`  3 blocos minerados. Bloco #2: ${minerador.nome} → Ana 10 BTC. Bloco #3: Ana → Bia 2 BTC.\n`));
  for (const carteira of Object.values(ambiente.carteiras)) campo(carteira.nome, formatarBTC(saldos.get(carteira.endereco) || 0));
  await pausa(cfg.pausa);

  // ------------------------------------------------------------------ 1
  titulo('FRAUDE 1 · Bia tenta gastar as moedas da Ana');
  console.log(c.cinza('  a) Bia coloca o endereço da Ana como origem, mas assina com a chave DELA:'));
  const golpeA = new Transacao({ de: ana.endereco, chavePublica: bia.chavePublica, para: bia.endereco, valor: btc(5), taxa: btc(0.0001), timestamp: Date.now() });
  golpeA.assinatura = bia.assinar(golpeA.dadosParaAssinar());
  mostrarTransmissaoDeTransacao(rede.transmitirTransacao(golpeA));

  console.log(c.cinza('\n  b) Bia usa a chave PÚBLICA da Ana (que é pública mesmo), mas não tem a privada:'));
  const golpeB = new Transacao({ de: ana.endereco, chavePublica: ana.chavePublica, para: bia.endereco, valor: btc(5), taxa: btc(0.0001), timestamp: Date.now() });
  golpeB.assinatura = bia.assinar(golpeB.dadosParaAssinar());
  mostrarTransmissaoDeTransacao(rede.transmitirTransacao(golpeB));

  console.log(c.cinza('\n  c) Bia pega uma transação verdadeira da Ana e troca o destino para ela mesma:'));
  const verdadeira = Transacao.criar(ana, minerador.endereco, btc(1), btc(0.0001));
  const adulterada = new Transacao({ ...verdadeira, para: bia.endereco });
  mostrarTransmissaoDeTransacao(rede.transmitirTransacao(adulterada));
  console.log(c.amarelo('\n  Moral: sem a chave privada não há assinatura válida, e a assinatura vale só para aqueles dados.'));
  await pausa(cfg.pausa);

  // ------------------------------------------------------------------ 2
  titulo('FRAUDE 2 · Ana tenta gastar mais do que tem');
  const gastona = Transacao.criar(ana, bia.endereco, btc(50), btc(0.001));
  console.log(`  ${gastona.descrever()} ${c.cinza('(assinatura verdadeira da Ana)')}`);
  mostrarTransmissaoDeTransacao(rede.transmitirTransacao(gastona));
  await pausa(cfg.pausa);

  // ------------------------------------------------------------------ 3
  titulo('FRAUDE 3 · Minerador ganancioso: coinbase de 1.000 BTC');
  const ganancioso = montarBloco(nos[0], minerador, cfg);
  ganancioso.transacoes[0].valor = btc(1000);
  ganancioso.atualizarMerkle();
  const r3 = minerar(ganancioso, { nonceMax: cfg.nonceMax });
  console.log(c.cinza(`  Ele faz o Proof of Work direitinho (${r3.tentativas.toLocaleString('pt-BR')} tentativas) e transmite:\n`));
  mostrarTransmissaoDeBloco(rede.transmitirBloco(ganancioso));
  console.log(c.amarelo('\n  Moral: todo o trabalho (e a energia) foi jogado fora. Trapacear não compensa.'));
  await pausa(cfg.pausa);

  // ------------------------------------------------------------------ 4
  titulo('FRAUDE 4 · Bloco sem Proof of Work');
  const preguicoso = montarBloco(nos[0], minerador, cfg);
  let n = 0;
  while (hashAtendeAlvo(preguicoso.calcularHash(n), preguicoso.alvo)) n++;
  preguicoso.nonce = n;
  preguicoso.hash = preguicoso.calcularHash(n);
  console.log(c.cinza(`  a) Transmite com o primeiro nonce, sem minerar: hash ${preguicoso.hash.slice(0, 20)}…\n`));
  mostrarTransmissaoDeBloco(rede.transmitirBloco(preguicoso));

  preguicoso.hash = '0'.repeat(cfg.zeros) + 'f'.repeat(64 - cfg.zeros);
  console.log(c.cinza(`\n  b) Agora mente o hash, escrevendo um "bonito": ${preguicoso.hash.slice(0, 20)}…\n`));
  mostrarTransmissaoDeBloco(rede.transmitirBloco(preguicoso));
  console.log(c.amarelo('\n  Moral: cada nó recalcula o hash com UMA conta. Achar é difícil; conferir é fácil.'));
  await pausa(cfg.pausa);

  // ------------------------------------------------------------------ 5
  titulo('FRAUDE 5 · Reescrever o passado');
  const atacante = nos[2]; // o atacante mexe na cópia de UM nó
  const cadeia = atacante.cadeia;
  console.log(`  O ${minerador.nome} se arrependeu de ter pago 10 BTC à Ana no bloco #2 e quer mudar para 5 BTC.`);
  console.log(c.cinza(`  Ele mexe na cópia da blockchain do ${atacante.nome}.\n`));

  const bloco2 = cadeia[2];
  const indice = bloco2.transacoes.findIndex((t) => !t.coinbase && t.para === ana.endereco);
  const original = bloco2.transacoes[indice];

  console.log(c.negrito('  Passo A: muda o valor de 10 para 5 BTC'));
  bloco2.transacoes[indice] = new Transacao({ ...original, valor: btc(5) });
  mostrarProblemas(atacante.verificarCadeia());

  console.log(c.negrito('\n  Passo B: assina de novo (a chave é dele) e recalcula a Merkle root'));
  const nova = bloco2.transacoes[indice];
  nova.assinatura = minerador.assinar(nova.dadosParaAssinar());
  bloco2.atualizarMerkle();
  mostrarProblemas(atacante.verificarCadeia());

  console.log(c.negrito('\n  Passo C: refaz o Proof of Work do bloco #2'));
  const rC = minerar(bloco2, { nonceMax: cfg.nonceMax });
  campo('novo hash #2', `${destacarZeros(bloco2.hash)} ${c.cinza(`(${rC.tentativas.toLocaleString('pt-BR')} tentativas)`)}`);
  mostrarProblemas(atacante.verificarCadeia());

  console.log(c.negrito('\n  Passo D: aponta o bloco #3 para o novo hash e refaz o Proof of Work dele também'));
  const bloco3 = cadeia[3];
  bloco3.hashAnterior = bloco2.hash;
  const rD = minerar(bloco3, { nonceMax: cfg.nonceMax });
  campo('novo hash #3', `${destacarZeros(bloco3.hash)} ${c.cinza(`(${rD.tentativas.toLocaleString('pt-BR')} tentativas)`)}`);
  mostrarProblemas(atacante.verificarCadeia());

  console.log(c.negrito('\n  E o resto da rede?'));
  for (const no of nos) {
    const marca = no === atacante ? c.vermelho('✗') : c.verde('✓');
    const nota = no === atacante ? c.vermelho('(cópia adulterada)') : c.cinza('(cópia original)');
    console.log(`  ${marca} ${no.nome.padEnd(16)} bloco #3 = ${no.topo.hash.slice(0, 20)}…  ${nota}`);
  }
  console.log(
    c.amarelo(
      '\n  Moral: a cópia adulterada ficou coerente, mas é diferente da cópia de todos os outros nós.\n' +
        '  Para a rede trocar de cadeia, o atacante precisaria de uma cadeia com MAIS trabalho acumulado\n' +
        '  do que a da rede honesta, que continua crescendo a cada ~10 minutos. Na vida real isso exige\n' +
        '  mais da metade de todo o poder de mineração do mundo: o "ataque de 51%".'
    )
  );
}

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
