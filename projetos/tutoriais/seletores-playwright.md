---
title: "Seletores no Playwright: getByRole, getByTestId e por que o teste quebra"
published: true
description: "O mapa dos seletores do Playwright, de onde cada um vem e os seletores frágeis que quebram o teste sem o site ter quebrado."
tags: playwright, testing, braziliandevs, beginners
canonical_url: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/seletores-playwright/
cover_image: https://tsvini.github.io/flowdesk/vida-de-qa/img/capa-playwright.jpg
---

*Esse tutorial é baseado nas aulas 18 e 19 do meu curso Playwright para Leigos.*

Um teste que quebra sem o site ter quebrado é o pior tipo de teste. E muitas vezes a causa é um seletor frágil. Aqui vai o mapa dos seletores do Playwright, de onde eles vêm e quais quebram à toa.

## O mapa do getBy

Todo comando que acha um elemento começa com `getBy`, que quer dizer "ache pelo". O que muda é o que vem depois:

- **getByRole:** ache pela função. Botão, link, campo, título. É o tipo de seletor que o Playwright recomenda, porque parte do que a pessoa usa na tela.
- **getByText:** ache pelo texto que aparece.
- **getByPlaceholder:** pelo texto cinza de dentro do campo.
- **getByLabel:** pela etiqueta escrita do lado do campo.
- **getByTestId:** por uma etiqueta que o próprio desenvolvedor deixou no código, só pra teste.

## De onde vem tudo isso?

Do código da página. No curso, o site é o Sauce Demo. Clique com o botão direito no campo Username e escolha Inspecionar. O que aparece, resumido:

`Inspecionar (resumido)`

```html
<input placeholder="Username" data-test="username">
```

Esse `placeholder` é o que o `getByPlaceholder` usa. E esse `data-test` é a tal etiqueta de teste. Então o mesmo campo pode ser achado de mais de um jeito:

`login.spec.js`

```javascript
await page.getByPlaceholder('Username').fill('standard_user');
await page.getByTestId('username').fill('standard_user');
```

No projeto do curso, o `getByTestId` procura o atributo `data-test` porque o config diz isso:

`playwright.config.js (trecho)`

```javascript
use: {
  baseURL: 'https://www.saucedemo.com',
  testIdAttribute: 'data-test',
},
```

## Os seletores que quebram à toa

Agora o seletor que muita gente copia do navegador: um caminho enorme, com `div`, `div`, `form`, `div`, `input`. Traduzindo: dentro da div, dentro de outra div, dentro do formulário, o primeiro campo.

Ele descreve o caminho até o campo, não o campo. Se o desenvolvedor colocar uma div a mais, esse caminho deixa de existir e o teste quebra, mesmo com o login funcionando perfeitamente.

Outro exemplo frágil: achar pela classe de estilo, tipo `.btn_action`. Classe de visual costuma mudar quando alguém mexe na aparência do site.

Agora os bons:

`login.spec.js`

```javascript
page.getByPlaceholder('Username')
page.getByRole('button', { name: 'Login' })
```

Eles descrevem o que a pessoa vê na tela.

## Regra prática

Prefira os seletores que representam o que a pessoa vê e usa: função, etiqueta, placeholder e texto. Quando isso não for suficiente, use uma etiqueta de teste estável, feita pra automação. É por isso que o `getByTestId` é bom quando existe: a etiqueta foi criada só pra teste, e é bem mais difícil alguém mudar sem querer.

## Um cuidado: achar um elemento só

O seletor precisa achar um elemento só. Na página de produtos, um `getByRole('button')` sem nome acha um monte de botões, e o Playwright reclama. Esse erro se chama **strict mode violation**: modo rigoroso, achou mais de um.

A solução é ser mais específico, colocando o nome do botão, por exemplo.

## Resumindo

- Todo seletor começa com `getBy`: role, text, placeholder, label ou test id.
- Inspecione a página pra ver de onde vem cada um.
- Caminho de div e classe de estilo quebram sem o site quebrar.
- Prefira o que a pessoa usa na tela, e o test id quando existir.
- Achou mais de um? Seja mais específico.

---

Se quiser continuar daqui, o tutorial também tá no meu site, com botão de copiar em cada código: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/seletores-playwright/?origem=devto

E lá tem os outros tutoriais grátis e os meus cursos (Cypress, Playwright e Vida de QA): https://tsvini.github.io/flowdesk/vida-de-qa/?origem=devto
