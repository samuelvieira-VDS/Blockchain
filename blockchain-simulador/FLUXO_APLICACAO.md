# Fluxo principal do simulador de blockchain

Abra o terminal na pasta `blockchain-simulador` e execute `npm run aula`.
Pressione Enter a cada etapa para avançar. A execução padrão minera cinco
blocos após o gênese e exibe os endereços, os saldos e a cadeia final.

## Participantes

- **Dez carteiras.** Cinco pertencem aos mineradores e cinco a Ana, Bia,
  Carlos, Diana e Eduardo. Cada carteira gera seu endereço e usa sua chave
  privada para assinar transferências.
- **Cinco mineradores.** O simulador escolhe um por bloco, na ordem de 1 a 5.
  Se a execução tiver mais de cinco blocos, o rodízio recomeça no Minerador 1.
- **Quatro nós validadores.** Uberaba, Uberlândia, Paracatu e Patrocínio mantêm
  cópias próprias da cadeia e das transações pendentes.

## 1. Preparar a simulação

Em [simulacao.js](simulacao.js), `lerConfig()` lê as opções do terminal,
como a dificuldade e o número de blocos. Em seguida, `principal()` chama
`criarAmbiente()`, de [cenario.js](src/cenario.js), que cria as dez
carteiras, minera o bloco gênese (altura 0) e entrega uma cópia a cada nó.
A cada rodada, `principal()` chama `transacoesAntesDoBloco()` para preparar
os pagamentos previstos e `minerarBlocoComEtapas()` para conduzir a mineração.

## 2. Acompanhar um pagamento até a mempool

No bloco 1, o Minerador 1 recebe 50 BTC pela recompensa de mineração.
Antes do bloco 2, `transacoesAntesDoBloco()` chama `enviar()` para
preparar o pagamento de **10 BTC à Ana**, com taxa de **0,001 BTC**.

- `Transacao.criar()` monta a transferência e chama `Carteira.assinar()`.
  A assinatura usa a chave privada do Minerador 1 e permite verificar se
  ele autorizou aquele valor, destino e taxa. [transacao.js](src/transacao.js) · [carteira.js](src/carteira.js)
- `Rede.transmitirTransacao()` envia uma cópia para cada nó.
  `No.receberTransacao()` confere a origem, a assinatura e o saldo
  disponível, reservando os valores dos pagamentos que já estão pendentes.
  Se passar nas verificações, o pagamento entra na **mempool**, a lista de
  transações à espera de um bloco. Nesse ponto, o saldo confirmado da Ana
  ainda é zero. [rede.js](src/rede.js) · [no.js](src/no.js)

## 3. Montar e minerar o bloco

`minerarBlocoComEtapas()` seleciona o Minerador 2 pelo rodízio.
`montarBloco()` escolhe até dez transações pendentes, priorizando as
maiores taxas. Depois, `Transacao.coinbase()` cria a primeira transação
do bloco, que destina ao Minerador 2 o subsídio de 50 BTC mais as taxas do
bloco. O subsídio é calculado por `subsidio()`. [minerador.js](src/minerador.js) · [regras.js](src/regras.js)

`Bloco.calcularMerkle()` gera a raiz de Merkle, um resumo das transações,
e `Bloco.cabecalho()` reúne os campos que entram no cálculo do hash,
incluindo a raiz de Merkle, o hash do bloco anterior, o alvo e o nonce.
O hash anterior é a referência que liga o bloco 2 ao bloco 1. [bloco.js](src/bloco.js)

`minerar()` começa pelo nonce zero e usa `sha256d()` para aplicar SHA-256
duas vezes ao cabeçalho. `hashAtendeAlvo()` verifica se o resultado é
menor ou igual ao alvo. O **nonce** é o número que o minerador incrementa
para testar outro hash. Se atingir o limite sem sucesso, ele muda o
extranonce na coinbase, chama `Bloco.atualizarMerkle()` e recomeça do zero.
Encontrar um hash válido é a **prova de trabalho**. [minerador.js](src/minerador.js) · [cripto.js](src/cripto.js)

## 4. Validar o bloco e confirmar o pagamento

`Rede.transmitirBloco()` envia uma cópia para cada nó.
`No.receberBloco()` chama `No.validarBloco()`, que usa
`Bloco.calcularHash()` para conferir o hash informado. Também verifica
o alvo, o vínculo com o bloco anterior, as assinaturas, os saldos e o
limite da recompensa. O minerador precisou testar nonces até acertar.
Cada nó já recebe o nonce encontrado e pode conferir a prova recalculando
o hash do cabeçalho. [rede.js](src/rede.js) · [no.js](src/no.js)

Ao aprovar o bloco, `No.receberBloco()` adiciona a cópia à cadeia e
retira da mempool as transações incluídas. `No.saldos()` usa
`calcularSaldos()` para percorrer a cadeia e apurar os saldos confirmados.
Agora Ana tem **10 BTC**. O Minerador 2 recebe **50,0015 BTC**,
somando o subsídio de 50 BTC e as taxas de 0,001 BTC do pagamento à Ana
e de 0,0005 BTC do pagamento à Bia. `mostrarSaldos()` exibe esses valores,
e `mostrarCadeia()` compara os hashes no topo das cópias dos quatro nós
ao fim da simulação. [no.js](src/no.js) · [simulacao.js](simulacao.js)

## O que mostrar no terminal

| Bloco | Minerador da vez | O que observar |
|---|---|---|
| 1 | Minerador 1 | A coinbase credita o subsídio inicial de 50 BTC. |
| 2 | Minerador 2 | O Minerador 1 paga 10 BTC à Ana e 5 BTC à Bia. O Minerador 2 recebe o subsídio e as taxas dessas transferências. |
| 3 | Minerador 3 | Ana envia 2 BTC à Bia, e Bia envia 0,5 BTC à Ana. |
| 4 | Minerador 4 | O Minerador 3 envia 1 BTC a Carlos, Diana e Eduardo, cada um. Ana envia 0,1 BTC à Bia. Com o halving padrão, o subsídio cai para 25 BTC. |
| 5 | Minerador 5 | Bia envia 0,1 BTC à Ana. No fim, compare os saldos e confira se todos os nós terminaram com o mesmo hash no topo. |
