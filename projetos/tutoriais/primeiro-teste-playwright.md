---
title: "Seu primeiro teste com Playwright, do zero"
published: true
description: "Crie o projeto, instale o Playwright e escreva um teste de login que confere se entrou mesmo."
tags: playwright, testing, braziliandevs, beginners
canonical_url: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/primeiro-teste-playwright/
cover_image: https://tsvini.github.io/flowdesk/vida-de-qa/img/capa-playwright.jpg
---

*Esse tutorial é baseado nas aulas 8 a 15 do meu curso Playwright para Leigos.*

Neste tutorial você cria um projeto do zero, instala o Playwright e escreve um teste de login que não só clica, mas confere se entrou mesmo.

## Antes de começar

Você precisa do VS Code e do Node.js instalados. No curso tem uma aula pra cada um, clique por clique.

## 1. Criar o projeto e abrir o terminal

1. Nos seus Documentos, crie uma pasta chamada `meu-primeiro-playwright`, tudo minúsculo e com traço no lugar do espaço. Nomes simples, sem espaço e sem acento, evitam problemas com caminhos e comandos.
2. No VS Code, clique em **File**, **Open Folder** e escolha essa pasta. Se ele perguntar se você confia nos autores, clique em **Yes**: o autor é você.
3. Abra o terminal dentro do VS Code pelo menu **Terminal**, **New Terminal**. O caminho antes do cursor tem que terminar com `meu-primeiro-playwright`: é sinal de que o terminal está dentro do projeto.

## 2. Instalar o Playwright

É um comando só:

```bash
npm init playwright@latest
```

Na primeira vez, ele pergunta se pode instalar um ajudante: aperte **y** e Enter. Depois vêm quatro perguntas:

1. **TypeScript ou JavaScript?** Escolha JavaScript. Assim você foca primeiro em aprender automação, sem outra linguagem no caminho.
2. **Onde guardar os testes?** Ele já sugere a pasta `tests`. Só aperte Enter.
3. **Quer um workflow do GitHub Actions?** Digite **y**. É ele que, mais pra frente, faz os seus testes rodarem sozinhos.
4. **Instalar os navegadores do Playwright?** Enter, que é sim. Ele baixa o Chromium, o Firefox e o WebKit.

No Linux aparece uma pergunta a mais, sobre as dependências do sistema: responda **y**. Quando aparecer `Happy hacking` no final, deu tudo certo.

## 3. Os arquivos que ele criou

- `tests`: onde ficam os seus testes. Já vem com um exemplo, o `example.spec.js`. Arquivo que termina em `.spec.js` é arquivo de teste.
- `playwright.config.js`: o painel de controle, com coisas como em quais navegadores rodar e como gerar o relatório.
- `package.json`: a ficha do projeto, com o nome e as ferramentas que ele usa.
- `node_modules`: as dependências, o Playwright e tudo que ele precisa. Fica enorme, mas você não mexe nela.
- `.gitignore`: a lista do que não vai pro GitHub, como a `node_modules`.
- `.github`: guarda o workflow que você pediu na instalação.

## 4. Rodar o exemplo e ver o relatório

```bash
npx playwright test
```

Nenhuma janela de navegador abre: por padrão o Playwright roda em modo headless, sem janela, e por isso mais rápido. O resultado mostra 6 passaram, mesmo o arquivo tendo só 2 testes. É que cada teste rodou nos 3 navegadores. No final ele dá uma dica de comando:

```bash
npx playwright show-report
```

O relatório abre no navegador com cada teste, em cada navegador, quanto tempo levou e se passou ou falhou. Pra fechar, volte no terminal e aperte **Ctrl C**.

## 5. A receita de um teste: test e expect

Agora o código é seu. Apague o exemplo (botão direito no `example.spec.js`, **Delete**) e crie na pasta `tests` um arquivo novo chamado `login.spec.js`.

`tests/login.spec.js`

```javascript
import { test, expect } from '@playwright/test';

test('entra com usuário e senha', async ({ page }) => {

});
```

Lendo em português: a primeira linha traz o `test` e o `expect` de dentro do Playwright. O `test` cria um teste e o `expect` confere o resultado. Na linha do teste: crie um teste com este nome, que tem esperas (`async`), me dê o navegador (`page`) e faça o que estiver aqui dentro. O `page` é o navegador que o Playwright te entrega pronto: é com ele que você abre sites, digita e clica.

## 6. Abrir o site com page.goto

Dentro do teste:

`tests/login.spec.js`

```javascript
await page.goto('https://www.saucedemo.com/');
```

Go to é "ir para". E o `await` quer dizer: espere esse passo terminar antes de ir pro próximo. O Sauce Demo é uma lojinha feita pra quem está aprendendo a testar. Pra ver o navegador abrindo, rode só no Chromium e com a janela aparecendo:

```bash
npx playwright test --headed --project=chromium
```

## 7. Preencher os campos com getByPlaceholder e fill

Dentro do campo de usuário está escrito **Username**, em cinza. Isso se chama placeholder, e o Playwright acha campos exatamente por isso. O usuário e a senha de treino o próprio site mostra embaixo do formulário.

`tests/login.spec.js`

```javascript
await page.getByPlaceholder('Username').fill('standard_user');
await page.getByPlaceholder('Password').fill('secret_sauce');
```

Em português: na página, ache o campo que tem Username escrito dentro e preencha com standard_user. O `fill` apaga o que tiver no campo e digita o texto novo.

## 8. Clicar e conferir com getByRole e expect

O botão tem o texto Login, e o Playwright também sabe que ele é um botão. É daí que vem o `getByRole`: role quer dizer papel, ou função.

`tests/login.spec.js`

```javascript
await page.getByRole('button', { name: 'Login' }).click();
```

Mas o teste pode clicar no botão e mesmo assim o login dar errado. Se ninguém conferir nada, o teste termina sem perceber o problema. É pra isso que existe o `expect`, algo como "eu espero que". Depois do login, o endereço do navegador passa a ter `inventory.html`. Essa mudança é a prova de que entrou:

`tests/login.spec.js`

```javascript
await expect(page).toHaveURL(/inventory/);
```

As duas barras em volta de inventory criam uma busca por padrão: a URL precisa ter a palavra inventory em algum lugar.

> Ação não é validação. Clicar é uma ação, o `expect` é a conferência. Um teste de verdade normalmente precisa dos dois.

## O teste completo

`tests/login.spec.js`

```javascript
import { test, expect } from '@playwright/test';

test('entra com usuário e senha', async ({ page }) => {
  await page.goto('https://www.saucedemo.com/');
  await page.getByPlaceholder('Username').fill('standard_user');
  await page.getByPlaceholder('Password').fill('secret_sauce');
  await page.getByRole('button', { name: 'Login' }).click();
  await expect(page).toHaveURL(/inventory/);
});
```

> Rode de novo e ele passa. E dessa vez não só porque conseguiu clicar: passou porque confirmou que o login funcionou.

---

Se quiser continuar daqui, o tutorial também tá no meu site, com botão de copiar em cada código: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/primeiro-teste-playwright/?origem=devto

E lá tem os outros tutoriais grátis e os meus cursos (Cypress, Playwright e Vida de QA): https://tsvini.github.io/flowdesk/vida-de-qa/?origem=devto
