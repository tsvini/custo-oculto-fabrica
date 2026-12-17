---
title: "Trace Viewer do Playwright: descubra por que o teste falhou"
published: true
description: "Como gravar e abrir o trace, as quatro partes do Trace Viewer e as três perguntas pra investigar um teste que falhou no GitHub."
tags: playwright, testing, braziliandevs, debugging
canonical_url: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/trace-viewer-playwright/
cover_image: https://tsvini.github.io/flowdesk/vida-de-qa/img/capa-playwright.jpg
---

*Esse tutorial é baseado na aula 29 do meu curso Playwright para Leigos.*

Você chega de manhã e tem um aviso: um teste falhou no GitHub, de madrugada. Você não estava lá, não viu nada. Como descobrir o que aconteceu? É pra isso que existe o trace.

## A caixa-preta do teste

Trace quer dizer rastro. Pense na caixa-preta de um avião: ela grava tudo o que acontece no voo, pra depois alguém entender o que deu errado.

Na prática, o trace é um arquivo `.zip` com tudo do teste guardado dentro: cada passo, a tela de cada momento e os erros, se teve.

E qual a diferença pro UI Mode? O UI Mode é pra quando você está na frente da sua máquina, escrevendo o teste. O trace é pra investigar depois um teste que rodou num computador que você nem viu.

## Gravando o trace na sua máquina

```bash
npx playwright test --trace on
```

On quer dizer ligado: grave o trace. Quando termina, abra o relatório e clique num teste. Lá embaixo, em Traces, está o arquivo gravado. Clique nele, e abre o Trace Viewer.

## As quatro partes do Trace Viewer

Parece muita coisa, mas são só quatro partes:

1. **Em cima:** uma faixa de miniaturas. A tela do teste ao longo do tempo, como os quadros de um filme.
2. **Na esquerda:** a lista do que o teste fez, na ordem. Cada linha é uma linha do seu código: abriu o site, preencheu o usuário, a senha, clicou e conferiu.
3. **No meio:** a página. Clique num passo da lista, e ela mostra a tela exatamente naquele momento.
4. **Embaixo:** os detalhes do passo escolhido. Na aba Call: o que ele fez, em qual campo ou botão, e quanto tempo levou.

## Investigando como um detetive

Com o teste que falhou aberto, responda três perguntas:

1. **Qual passo falhou?** O que ficou vermelho. No exemplo do curso, o último: a conferência do texto "Mochila".
2. **O que a tela mostrava naquele momento?** A página de produtos, com a mochila escrita "Sauce Labs Backpack".
3. **O que o erro diz?** Na aba Errors: o teste esperava a palavra "Mochila" e encontrou "Sauce Labs Backpack". E a aba Source mostra a linha do seu código onde ele falhou.

Com essas três respostas, você já sabe o que aconteceu, sem rodar o teste de novo. E se for um bug do site, dá pra anexar esse trace no card do bug.

Tem ainda mais duas abas. Console: os avisos que a própria página escreveu. Network: os pedidos que ela fez pro servidor. Num sistema de verdade, elas ajudam a saber se o problema está na tela ou no servidor.

## E no GitHub?

No config do projeto já vem esta linha:

`playwright.config.js (trecho)`

```javascript
trace: 'on-first-retry',
```

Retry quer dizer tentar de novo. Quando um teste falha lá, ele tenta mais uma vez e grava o trace dessa segunda tentativa. Ou seja: no GitHub, ele grava sozinho.

Pra abrir um trace que alguém te mandou, ou que você baixou do GitHub:

```bash
npx playwright show-trace arquivo.zip
```

## Resumindo

- Na sua máquina: `--trace on`.
- No GitHub: o config já cuida disso com `on-first-retry`.
- Pra investigar: qual passo falhou, o que a tela mostrava e o que o erro diz.

---

Se quiser continuar daqui, o tutorial também tá no meu site, com botão de copiar em cada código: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/trace-viewer-playwright/?origem=devto

E lá tem os outros tutoriais grátis e os meus cursos (Cypress, Playwright e Vida de QA): https://tsvini.github.io/flowdesk/vida-de-qa/?origem=devto
