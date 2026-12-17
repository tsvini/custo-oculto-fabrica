---
title: "Auto-wait no Playwright: por que você não precisa de waitForTimeout"
published: true
description: "O que o Playwright espera sozinho antes de clicar e conferir, como aumentar o timeout só onde precisa e o que não fazer."
tags: playwright, testing, braziliandevs, beginners
canonical_url: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/auto-wait-playwright/
cover_image: https://tsvini.github.io/flowdesk/vida-de-qa/img/capa-playwright.jpg
---

*Esse tutorial é baseado na aula 22 do meu curso Playwright para Leigos.*

É comum encontrar testes com espera fixa: espera três segundos, depois clica. No Playwright, na maioria das vezes você não precisa disso. Ele já espera sozinho, e isso tem nome: auto-wait, espera automática.

## O que o Playwright espera sozinho

Antes de clicar, o Playwright confere sozinho se o elemento está pronto pra receber o clique:

- se está visível;
- se está parado;
- se está habilitado;
- e se nada está na frente dele.

E os `expect` que conferem a página, como o `toHaveURL` e o `toBeVisible`, também tentam de novo. Por padrão, por até cinco segundos.

## Testando com um usuário lento

Pra ver isso acontecendo, o curso usa um usuário especial do Sauce Demo, o `performance_glitch_user`. Ele é lento de propósito: às vezes o login passa de cinco segundos.

Então, só na conferência depois do login, a gente dá mais tempo: um `timeout` de 10000 dentro dos parênteses. São milissegundos: espere até dez segundos, só nessa conferência. Os outros `expect` continuam com cinco. No projeto do curso fica assim:

`usuarios.spec.js (trecho)`

```javascript
await page.getByTestId('login-button').click();
// o performance_glitch_user é lento: 10 segundos em vez de 5
await expect(page.getByTestId('title')).toHaveText('Products', { timeout: 10000 });
```

Rodando com o navegador aparecendo, dá pra ver: o clique em Login acontece, a página demora, e o teste espera sozinho até a página de produtos aparecer. Repara: ele não espera dez segundos. Espera **até** dez. Apareceu antes? Segue antes.

## O que não fazer

`não faça isso`

```javascript
await page.waitForTimeout(3000);
```

Isso para o teste por três segundos sempre, mesmo quando o site já carregou. Deixa tudo lento, e ainda pode falhar se um dia demorar quatro.

## Regra prática

Confie na espera automática, e aumente o timeout só no lugar onde o sistema é lento de verdade.

E se você já tem teste que às vezes passa e às vezes falha sem ninguém mexer em nada, a causa quase sempre é uma espera errada. Isso tem nome: teste flaky.

---

Se quiser continuar daqui, o tutorial também tá no meu site, com botão de copiar em cada código: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/auto-wait-playwright/?origem=devto

E lá tem os outros tutoriais grátis e os meus cursos (Cypress, Playwright e Vida de QA): https://tsvini.github.io/flowdesk/vida-de-qa/?origem=devto
