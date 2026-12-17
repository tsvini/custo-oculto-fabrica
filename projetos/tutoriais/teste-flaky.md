---
title: "Teste flaky: às vezes passa, às vezes falha. Como achar a causa"
published: true
description: "Por que o teste instável é perigoso, por que aumentar a espera não resolve e como caçar flaky com repeat-each."
tags: playwright, testing, braziliandevs, beginners
canonical_url: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/teste-flaky/
cover_image: https://tsvini.github.io/flowdesk/vida-de-qa/img/capa-playwright.jpg
---

*Esse tutorial é baseado na aula 71 do meu curso Playwright para Leigos.*

Rodei o mesmo teste dez vezes seguidas: nove passaram e uma falhou. Esperava seis produtos e encontrou zero. E eu não mudei uma linha. Rodei de novo, o mesmo comando, e passaram as dez. Esse é o teste flaky: às vezes passa, às vezes falha, sem nenhuma mudança que explique.

## Por que ele é perigoso

O time para de confiar nos testes e começa a ignorar o vermelho. Até o dia em que o vermelho era um bug de verdade.

## Um flaky de propósito

Pra ver isso acontecendo, o curso monta um teste de exemplo: abre o site, faz o login com o usuário lento do Sauce Demo e espera quatro segundos e meio, fixos, com o `waitForTimeout`. Depois conta os produtos e confere que são seis.

`a linha do problema`

```javascript
await page.waitForTimeout(4500);
```

O problema: esse usuário é lento de propósito. Às vezes a página carrega em quatro segundos, às vezes em cinco. Quando demora mais que a espera, a conta dá zero, e o teste falha.

## A reação mais comum (e errada)

Aumentar a espera. Às vezes parece resolver. Mas aí o teste sempre espera, mesmo quando a página já carregou. E no dia em que o sistema levar mais, falha de novo.

## O jeito certo: esperar o que importa

Em vez de tempo fixo, um `expect` que espera sozinho até o primeiro produto aparecer, com um timeout maior só nessa conferência. Ele não espera dez segundos: espera **até** dez. Apareceu em quatro? Segue em quatro.

## Caçando teste instável

Pra descobrir se um teste é flaky, rode ele várias vezes seguidas com o `repeat-each`:

```bash
npx playwright test --repeat-each=10
```

Se falhar uma vez em dez, tem coisa pra investigar.

E o `retries` do config faz o GitHub tentar de novo quando um teste falha:

`playwright.config.js (trecho)`

```javascript
retries: process.env.CI ? 2 : 0,
```

Ajuda, mas guarde essa: **retry diminui o estrago, não corrige a causa**.

## No trabalho

Apareceu um flaky? Investigue a causa. Quase sempre é uma espera errada, ou um teste que depende de outro. E evite o tempo fixo.

---

Se quiser continuar daqui, o tutorial também tá no meu site, com botão de copiar em cada código: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/teste-flaky/?origem=devto

E lá tem os outros tutoriais grátis e os meus cursos (Cypress, Playwright e Vida de QA): https://tsvini.github.io/flowdesk/vida-de-qa/?origem=devto
