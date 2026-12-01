# Simulador de blockchain e mineração (Proof of Work)

Simulador didático em Node.js para executar com os alunos. Ele mostra no terminal,
passo a passo, as etapas do fluxograma da aula:

```
 Cabeçalho do bloco ──► SHA-256 duplo ──► hash ≤ alvo? ──Não──► n = n + 1 e tenta de novo
   (nonce = n)          (64 dígitos)          │
                                             Sim
                                              ▼
 Bloco aceito + recompensa ◄── Nós validam o hash ◄── Transmite o bloco
     (coinbase)                 e as transações        para toda a rede
```

Não precisa instalar nada além do Node.js: o projeto usa só o módulo `crypto`,
que já vem com ele.

## Requisitos

- Node.js 18 ou mais recente (`node -v` para conferir). Baixe em https://nodejs.org

## Como executar

Descompacte o zip, abra o terminal dentro da pasta e rode:

| Comando | O que faz |
|---|---|
| `npm start` | Simulação completa: 5 blocos, um por minerador, etapa por etapa |
| `npm run aula` | A mesma coisa, mas pausando a cada etapa (aperte Enter para seguir) |
| `npm run fraude` | Cinco tentativas de fraude sendo barradas pela rede |
| `npm run fraude-aula` | As fraudes, pausando entre elas |
| `npm run dificil` | Dificuldade 5 zeros: dá para sentir a mineração ficar 16× mais lenta |
| `npm run halving` | 5 blocos: mostra a recompensa caindo pela metade |
| `npm run extranonce` | Limita o nonce para mostrar o extranonce em ação |

Também dá para rodar direto com `node simulacao.js` e combinar opções:

```
node simulacao.js --zeros=5 --blocos=4 --pausa
```

| Opção | Padrão | Significado |
|---|---|---|
| `--zeros=N` | 4 | Dificuldade: zeros hexadecimais exigidos (1 a 8) |
| `--blocos=N` | 5 | Quantos blocos minerar |
| `--pausa` | — | Espera Enter entre as etapas |
| `--detalhe=N` | 8 | Quantas tentativas mostrar uma a uma |
| `--halving=N` | 4 | De quantos em quantos blocos o subsídio cai pela metade (no Bitcoin: 210.000) |
| `--nonce-max=N` | 4294967295 | Limite do nonce (no Bitcoin: 32 bits) |

## O que acontece na simulação

São criadas dez carteiras com chaves secp256k1: cinco dos mineradores e cinco
de Ana, Bia, Carlos, Diana e Eduardo. Cada um dos quatro nós (Uberaba, Uberlândia,
Paracatu e Patrocínio) tem sua própria cópia da blockchain. Os mineradores
se revezam por bloco, na ordem de 1 a 5.

1. **Bloco 1:** o Minerador 1 recebe as primeiras moedas pela coinbase.
2. **Bloco 2:** o Minerador 1 paga 10 BTC à Ana e 5 BTC à Bia.
3. **Bloco 3:** a Ana paga 2 BTC à Bia e a Bia paga 0,5 BTC à Ana.
4. **Bloco 4:** o Minerador 3 paga 1 BTC a cada um de Carlos, Diana e Eduardo.
   A Ana envia 0,1 BTC à Bia, e o subsídio cai de 50 para 25 BTC.
5. **Bloco 5:** a Bia envia 0,1 BTC à Ana e o Minerador 5 recebe a coinbase.

Em cada bloco aparecem as seis etapas do fluxograma. A etapa 5 lista as dez
verificações que cada nó faz antes de aceitar o bloco.

Para apresentar a execução em aula, consulte o [roteiro do fluxo principal](FLUXO_APLICACAO.md).

## As fraudes (`npm run fraude`)

1. **Bia tenta gastar as moedas da Ana**: com a chave errada, com a chave pública da
   Ana e adulterando uma transação verdadeira. Todas são recusadas.
2. **Ana tenta gastar mais do que tem**: recusada por saldo insuficiente.
3. **Minerador ganancioso**: faz o Proof of Work, mas se paga 1.000 BTC. O bloco é recusado.
4. **Bloco sem Proof of Work**: e depois com um hash falso. Recusado com uma única conta.
5. **Reescrever o passado**: o Minerador tenta reduzir um pagamento antigo. A cada passo
   aparece o que quebra (assinatura, Merkle root, hash, elo com o bloco seguinte), até
   ele ter que refazer o Proof of Work de todos os blocos. Mesmo assim, a cópia dele
   fica diferente da de todos os outros nós.

## Onde está cada etapa no código

| Etapa do slide | Arquivo e função |
|---|---|
| 1. Cabeçalho do bloco (nonce = n) | `src/minerador.js` → `montarBloco()` e `src/bloco.js` → `cabecalho()` |
| 2. SHA-256 duplo | `src/cripto.js` → `sha256d()` |
| 3. hash ≤ alvo? / n = n + 1 | `src/cripto.js` → `hashAtendeAlvo()` e o laço em `src/minerador.js` → `minerar()` |
| 4. Transmite o bloco | `src/rede.js` → `transmitirBloco()` |
| 5. Nós validam | `src/no.js` → `validarBloco()` |
| 6. Bloco aceito + recompensa | `src/no.js` → `receberBloco()` e a coinbase em `src/minerador.js` |
| Assinaturas e endereços | `src/carteira.js` e `src/transacao.js` |
| Raiz de Merkle | `src/cripto.js` → `merkleRoot()` |

## Sugestões de atividades

1. Rode com `--zeros=3`, `4`, `5` e `6` e anote o tempo. Cada zero a mais multiplica o
   trabalho médio por quanto? (Resposta: por 16.)
2. Com a velocidade (H/s) que aparece no seu computador, estime quanto tempo levaria
   para achar um hash com 19 zeros, como o do bloco 840.000 do Bitcoin.
3. Em `simulacao.js`, na função `transacoesAntesDoBloco()`, crie uma nova pessoa e novas
   transações.
4. Em `src/no.js`, comente uma das verificações de `validarBloco()` e rode
   `npm run fraude`. Qual fraude passa a ser aceita?
5. Mude o `maxTransacoes` em `montarBloco()` para 1. Qual transação o minerador escolhe
   primeiro, e por quê? (Resposta: a de maior taxa.)

## Simplificações em relação ao Bitcoin real

- **Saldos em vez de UTXOs:** aqui cada endereço tem um saldo, como uma conta. No Bitcoin,
  cada transação gasta "notas" recebidas antes (as entradas) e devolve o troco.
- **Cabeçalho em texto:** o cabeçalho é um texto com campos separados por `|`, para ficar
  legível. No Bitcoin ele tem 80 bytes em formato binário, e o hash é exibido com os
  bytes invertidos.
- **Endereço:** usa SHA-256 duplo e o prefixo `sim1`. No Bitcoin usa SHA-256 + RIPEMD-160
  e a codificação bech32 (`bc1…`).
- **Alvo fixo:** a dificuldade não se ajusta sozinha. No Bitcoin ela é recalculada a cada
  2.016 blocos para manter cerca de 10 minutos por bloco.
- **Mineração em rodízio:** o programa escolhe um dos cinco mineradores por altura.
- **Subsídio inicial de 50 BTC** (como em 2009), com halving a cada 4 blocos, para dar
  para ver o halving na aula.
