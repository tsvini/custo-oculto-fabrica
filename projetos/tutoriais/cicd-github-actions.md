---
title: "CI/CD com GitHub Actions: seus testes rodando sozinhos"
published: true
description: "O que é CI e CD, as peças do GitHub Actions e o seu primeiro pipeline rodando os testes do Cypress."
tags: githubactions, testing, braziliandevs, beginners
canonical_url: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/cicd-github-actions/
cover_image: https://tsvini.github.io/flowdesk/vida-de-qa/img/capa-cypress.jpg
---

*Esse tutorial é baseado nas 3 primeiras aulas do módulo de CI/CD do meu curso Cypress para Leigos.*

Neste tutorial você entende o que é CI e CD, conhece as peças do GitHub Actions e monta o seu primeiro pipeline, que roda os testes do Cypress sozinho a cada `git push`.

## O que é CI

Imagine um time de cinco pessoas mexendo no mesmo site, cada uma mudando um pedacinho várias vezes por dia. Se todo mundo tiver que lembrar de rodar os testes antes de mandar o código, uma hora alguém esquece. E o bug vai junto.

Pra isso existe o CI, de Continuous Integration, integração contínua. Integrar é juntar o seu código com o do resto do time, e é contínua porque acontece toda hora, a cada `git push`. Toda vez que alguém manda código novo pro GitHub, um robô acorda, pega esse código e roda todos os testes. Ninguém precisa lembrar de nada.

O caminho que o robô segue se chama **pipeline**, que em inglês é um cano: o código entra de um lado, passa por várias etapas e sai com o resultado. Se todos os testes passam, o pipeline fica verde. Se um falha, fica vermelho, e o time fica sabendo na hora, antes do bug chegar no cliente.

## E o CD?

O CD vem depois do CI. **Continuous Delivery**, entrega contínua: quando o pipeline fica verde, o código já fica pronto pra ir pro ar, esperando alguém apertar o botão. Algumas empresas tiram até o botão: aí é **Continuous Deployment**, também CD. Pipeline verde e o site vai pro ar sozinho. Colocar uma versão nova no ar se chama **deploy**.

> E o QA nisso tudo? Os testes que o robô roda são os testes que você escreve. Eles viram o porteiro do pipeline: se um falha, o código com bug não passa.

Existem várias ferramentas de CI, como GitHub Actions, GitLab CI, Azure DevOps e Jenkins. A ideia é a mesma em todas. Aqui a gente usa o GitHub Actions, que fica dentro do GitHub e é de graça em repositório público.

## As peças do GitHub Actions

Funciona igual uma receita de bolo: tem um nome, a hora de começar e os passos, um depois do outro.

- **Workflow**: a receita inteira. É um arquivo de texto dentro do seu projeto, na pasta `.github/workflows`. É ali que o GitHub procura as receitas.
- **Evento**: o que faz a receita começar. Aqui é o `push`: mandou código pro GitHub, a receita começa sozinha.
- **Job**: uma tarefa grande dentro do workflow. O nosso tem um só: rodar os testes.
- **Runner**: o computador que o GitHub empresta pra rodar o job. Ele liga, faz o job e é apagado no final, então cada vez começa do zero. O nosso usa o Ubuntu, um Linux, por isso aparece `ubuntu-latest`.
- **Steps**: os passos do job. Como o runner começa vazio, ele precisa fazer tudo que você fez no seu computador: pegar o código, instalar o Node, instalar o Cypress e rodar os testes.

Os steps são de dois tipos. A **action** é um passo pronto, que alguém já escreveu e você só usa, tipo mistura pronta de bolo. No arquivo ela aparece com `uses`. O **run** é um comando de terminal, igual aos que você digita no VS Code.

## YAML em 3 regrinhas

O workflow é escrito em YAML, num arquivo que termina em `.yml`. YAML não é linguagem de programação, é só um jeito organizado de escrever:

1. Nome, dois pontos e o valor.
2. O que está mais pra dentro pertence ao que está em cima.
3. O tracinho começa um item de lista.

```yaml
bolo:
  forno: 180 graus
  ingredientes:
    - farinha
    - ovos
    - leite
```

> No YAML, espaço importa. Se uma linha ficar desalinhada, o GitHub não consegue ler a receita e o pipeline falha antes de começar.

## Antes de montar

Você precisa de um projeto com Cypress que já esteja no GitHub, e do atalho `npm test` no `package.json`, que roda os testes sem abrir a janela do Cypress:

`package.json (parte dos scripts)`

```json
"scripts": {
  "test": "cypress run"
}
```

## O seu primeiro pipeline

No VS Code, clique com o botão direito no nome da pasta do projeto, **New Folder**, e crie a pasta `.github`, com o ponto na frente. Dentro dela, crie a pasta `workflows`. E dentro de workflows, um arquivo chamado `testes.yml`:

`.github/workflows/testes.yml`

```yaml
name: Testes do Cypress

on: push

jobs:
  testes:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: lts/*
      - run: npm ci
      - run: npm test
```

Linha por linha:

- `name`: o nome do workflow, que aparece no GitHub.
- `on: push`: rode quando acontecer um push.
- `jobs` e, dois espaços pra dentro, `testes`: o nome do nosso único job.
- `runs-on: ubuntu-latest`: roda no runner do GitHub, com Ubuntu.
- `actions/checkout`: uma action do próprio GitHub que copia o código do seu repositório pra dentro do runner. Sem ela, o runner não teria nem os seus testes.
- `actions/setup-node`: instala o Node. O `with` são as configurações, e `lts/*` pede a versão estável mais nova.
- `npm ci`: faz o mesmo trabalho do npm install, mas instala exatamente as versões anotadas no `package-lock.json`. Robô gosta de tudo igualzinho, toda vez.
- `npm test`: roda os testes.

Repare no alinhamento: os quatro passos começam com tracinho, todos na mesma coluna.

## Mandar pro GitHub e ver rodando

```bash
git add .
git commit -m "pipeline de testes"
git push
```

Esse push é exatamente o evento que o workflow está esperando. Abra o seu repositório no navegador e clique na aba **Actions**: o workflow já começou. A bolinha amarela girando quer dizer que está rodando. Clique nela e depois no job **testes** pra ver os passos ao vivo. O **Set up job** é o GitHub preparando o runner, e depois vêm os seus quatro passos.

No passo do `npm ci` pode aparecer um aviso amarelo do npm falando de install scripts. É só um aviso, não é erro: o pipeline continua normalmente.

> Terminou com o check verde: o robô baixou o código, instalou tudo e rodou os seus testes sem você encostar em nada. A partir de agora, todo push passa por esse teste.

---

Se quiser continuar daqui, o tutorial também tá no meu site, com botão de copiar em cada código: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/cicd-github-actions/?origem=devto

E lá tem os outros tutoriais grátis e os meus cursos (Cypress, Playwright e Vida de QA): https://tsvini.github.io/flowdesk/vida-de-qa/?origem=devto
