---
title: "Seu primeiro teste com Cypress, do zero"
published: true
description: "Do npm install ao teste verde: instale o Cypress e escreva um teste de login de verdade, passo a passo."
tags: cypress, testing, braziliandevs, beginners
canonical_url: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/primeiro-teste-cypress/
cover_image: https://tsvini.github.io/flowdesk/vida-de-qa/img/capa-cypress.jpg
---

*Esse tutorial é baseado nas aulas 7 a 12 do meu curso Cypress para Leigos.*

Neste tutorial você instala o Cypress e escreve um teste completo: ele abre uma loja de treino, digita usuário e senha, clica em Login e confere se entrou de verdade.

## Antes de começar

Você precisa do VS Code e do Node.js instalados, e de uma pasta de projeto aberta no VS Code, com o `package.json` criado. No curso tem uma aula pra cada uma dessas coisas, clique por clique. Aqui a gente parte do ponto em que isso já está pronto.

O site que a gente vai testar é o Sauce Demo, uma lojinha de mentira feita justamente pra treinar testes. Dá pra testar à vontade sem estragar nada.

## 1. Instalar o Cypress

O npm é a lojinha de ferramentas do Node. É dela que vem o Cypress. No terminal do VS Code, digite:

```bash
npm install cypress --save-dev
```

Pode demorar uns minutos, porque o Cypress é grandinho. O `--save-dev` avisa que o Cypress é uma ferramenta de quem desenvolve, e não uma parte do site em si. É tipo a régua do pedreiro: ele usa pra construir, mas ela não fica dentro da casa.

Quando terminar, aparecem duas coisas novas na pasta: a `node_modules`, onde o Cypress foi instalado de verdade (você nunca precisa mexer nela), e o `package-lock.json`. E no `package.json`, o Cypress aparece na lista de ferramentas do projeto. Isso quer dizer que deu tudo certo.

## 2. Abrir o Cypress pela primeira vez

```bash
npx cypress open
```

O npx é o primo do npm: o npm instala as ferramentas e o npx usa elas. Então `npx cypress open` quer dizer "usa o Cypress e abre ele".

1. Na janela que abrir, escolha **E2E Testing**. E2E quer dizer de ponta a ponta: é o teste que usa o site do jeito que uma pessoa usaria.
2. Ele mostra alguns arquivos de configuração que criou sozinho. Clique em **Continue**.
3. Escolha o navegador: o Chrome, se você tiver, ou o Electron, que já vem no Cypress. Clique em **Start E2E Testing**.

No VS Code apareceu uma pasta nova chamada `cypress`. É ali que os testes vão ficar.

## 3. A receita de um teste: describe e it

Na pasta `cypress`, dentro de `e2e`, clique com o botão direito, **New File**, e dê o nome `login.cy.js`. O `.cy` no nome é importante: é assim que o Cypress sabe que esse arquivo é um teste.

`cypress/e2e/login.cy.js`

```javascript
describe('Login', () => {
  it('entra com usuário e senha', () => {
    // os passos da receita vêm aqui
  })
})
```

O `describe` é o grupo de testes e o `it` é um teste, com um texto que explica o que ele faz. A setinha, os parênteses e as chaves parecem estranhos no começo, mas é só a forma de escrever: vai ser sempre igual. Os passos do teste ficam dentro das chaves do `it`.

## 4. Abrir o site com cy.visit

Todo comando do Cypress começa com `cy.`. O primeiro é o `visit`, que quer dizer visitar. Dentro do `it`, no lugar do comentário:

`cypress/e2e/login.cy.js`

```javascript
cy.visit('https://www.saucedemo.com')
```

Salve e volte pro Cypress. Clique em `login.cy.js`: ele abre o site sozinho. Na esquerda aparece cada passo que ele fez, na direita o site de verdade, e a bolinha verde quer dizer que o teste passou.

## 5. Preencher os campos com cy.get e type

Pra digitar num campo, o Cypress primeiro precisa achar esse campo. Quem acha as coisas é o `get`. E pra descobrir o nome do campo, a gente pergunta pro próprio site: clique com o botão direito no campo de usuário e escolha **Inspecionar**. No código que aparece, procure o `id`: ele é `user-name`. O id é tipo o CPF do elemento, não se repete na página. Pra avisar o Cypress que é um id, vai uma `#` na frente.

O usuário e a senha de teste o próprio Sauce Demo mostra, embaixo do formulário. O campo de senha tem o id `password`.

`cypress/e2e/login.cy.js`

```javascript
cy.get('#user-name').type('standard_user')
cy.get('#password').type('secret_sauce')
```

## 6. Clicar e conferir com click e should

Inspecionando o botão de entrar, o id dele é `login-button`. Pra clicar, o comando é o `click`.

Só que até aqui o teste só faz coisas. Ele ainda não confere nada, e um teste que não confere nada não é um teste de verdade. Pense como uma pessoa testando na mão: depois de entrar, a tela muda e aparece o título **Products**. Esse título só aparece se o login deu certo. Então é isso que o teste confere.

`cypress/e2e/login.cy.js`

```javascript
cy.get('#login-button').click()
cy.contains('Products').should('be.visible')
```

O `contains` acha um elemento pelo texto que aparece na tela, sem precisar de id. E o `should`, que quer dizer "deveria", é o coração do teste: aconteceu o que devia acontecer? Se sim, passa. Se não, fica vermelho e te avisa. Experimente trocar a senha por uma errada: o Cypress digita, clica e fica esperando o Products aparecer. Como ele nunca aparece, o teste falha.

## O teste completo

`cypress/e2e/login.cy.js`

```javascript
describe('Login', () => {
  it('entra com usuário e senha', () => {
    cy.visit('https://www.saucedemo.com')
    cy.get('#user-name').type('standard_user')
    cy.get('#password').type('secret_sauce')
    cy.get('#login-button').click()
    cy.contains('Products').should('be.visible')
  })
})
```

> Com a senha certa, salve e rode: o Cypress abre, digita, clica e confere. Verdinho. Esse é um teste completo, no mesmo formato dos que são feitos nas empresas.

---

Se quiser continuar daqui, o tutorial também tá no meu site, com botão de copiar em cada código: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/primeiro-teste-cypress/?origem=devto

E lá tem os outros tutoriais grátis e os meus cursos (Cypress, Playwright e Vida de QA): https://tsvini.github.io/flowdesk/vida-de-qa/?origem=devto
