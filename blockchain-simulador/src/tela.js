// Funções para deixar a saída do terminal organizada e colorida.

const readline = require('readline');
const { contarZeros } = require('./cripto');

const usarCor = process.stdout.isTTY && !process.env.NO_COLOR;
const cor = (codigo) => (texto) => (usarCor ? `\x1b[${codigo}m${texto}\x1b[0m` : String(texto));

const c = {
  negrito: cor('1'),
  cinza: cor('90'),
  vermelho: cor('31'),
  verde: cor('32'),
  amarelo: cor('33'),
  azul: cor('94'),
  laranja: cor('38;5;208'),
};

const LINHA = '═'.repeat(72);

function titulo(texto) {
  console.log('\n' + c.negrito(LINHA));
  console.log(c.negrito('  ' + texto));
  console.log(c.negrito(LINHA));
}

function etapa(numero, texto) {
  console.log('\n' + c.laranja(c.negrito(`ETAPA ${numero}`)) + c.negrito(` · ${texto}`));
}

function campo(nome, valor) {
  console.log(`  ${c.cinza(nome.padEnd(18))} ${valor}`);
}

function destacarZeros(hash) {
  const zeros = contarZeros(hash);
  return c.laranja(c.negrito(hash.slice(0, zeros))) + hash.slice(zeros);
}

function ok(texto) {
  console.log(`  ${c.verde('✓')} ${texto}`);
}

function erro(texto) {
  console.log(`  ${c.vermelho('✗')} ${texto}`);
}

// Pausa até o professor apertar Enter (só com a opção --pausa).
async function pausa(ativa) {
  if (!ativa || !process.stdin.isTTY) return;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  await new Promise((resolve) => rl.question(c.cinza('\n  [Enter] para continuar… '), resolve));
  rl.close();
}

module.exports = { c, titulo, etapa, campo, destacarZeros, ok, erro, pausa };
