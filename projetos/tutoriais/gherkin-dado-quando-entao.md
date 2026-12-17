---
title: "Gherkin sem mistério: Dado, Quando e Então"
published: true
description: "Como escrever cenários de teste que o time inteiro entende, e os 3 erros que mais aparecem."
tags: bdd, testing, braziliandevs, beginners
canonical_url: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/gherkin-dado-quando-entao/
cover_image: https://tsvini.github.io/flowdesk/vida-de-qa/img/udemy_capa2.jpg
---

*Esse tutorial é baseado no episódio 5 do meu curso Vida de QA.*

Seu plano de testes não é só pra você: a dev vai ler, o product owner vai ler, outro QA do time também. Gherkin é o jeito de escrever cenários que todo mundo lê e entende do mesmo jeito, sem você do lado explicando.

## As três palavras

Gherkin é um jeito de escrever cenários em linguagem normal, em português mesmo, seguindo sempre a mesma estrutura. E essa estrutura tem três palavras:

- **Dado**: o contexto. Onde você está, o que já aconteceu antes.
- **Quando**: a ação que o usuário faz.
- **Então**: o resultado esperado. O que tem que acontecer.

E tem o **E**, que junta mais uma informação na mesma parte, sem repetir a palavra.

## Um cenário de verdade

No curso, o sistema é o FlowDesk, um sistema de chamados de suporte. A funcionalidade é criar chamado, e o título é obrigatório. O cenário que confere essa regra fica assim:

`criar-chamado.feature`

```gherkin
Funcionalidade: Criar chamado

  Cenário: Criar chamado sem título
    Dado que estou na tela Novo chamado
    E preenchi a descrição
    E deixei o título vazio
    Quando clico em Criar chamado
    Então vejo a mensagem Título é obrigatório
    E o chamado não é criado
```

Qualquer pessoa do time consegue executar esse cenário sem te perguntar nada. E o caminho feliz, no mesmo formato:

`criar-chamado.feature`

```gherkin
  Cenário: Criar chamado (caminho feliz)
    Dado que estou na tela Novo chamado
    E preenchi o título e a descrição
    Quando clico em Criar chamado
    Então vejo a mensagem de sucesso
    E o chamado aparece com status Aberto
```

## Teste rápido: qual é o melhor Quando?

Pro caminho feliz, qual dessas três opções é o melhor Quando?

- **A)** Quando preencho o título, a descrição, clico em criar e confiro o status.
- **B)** Quando clico em Criar chamado.
- **C)** Quando o sistema valida o formulário.

> **Ver a resposta**
>
> É a B. O Quando é uma ação do usuário, uma só. A opção A junta tudo: o que é preparação vai pro Dado, e o que é conferência vai pro Então. E a opção C fala do que o sistema faz por dentro. Gherkin descreve o que a pessoa faz e o que ela vê.

## 3 jeitos de estragar um cenário

### 1. Então vago

*Então deve funcionar.* Funcionar como? Escreva o que a pessoa vê: a mensagem, a tela, o status.

### 2. Cenário que parece roteiro de clique

*Quando clico no campo título, digito o texto, aperto o Tab.* Isso é passo a passo de máquina, não comportamento. Escreva o que a pessoa quer fazer: quando crio um chamado sem título.

### 3. Dado que vira ação

*Dado que clico em Novo chamado.* O Dado é o cenário montado, não o que você faz: dado que estou na tela Novo chamado.

> Pra revisar rápido: **Dado** é estado, **Quando** é ação, **Então** é o que se vê.

## Quando o Gherkin vira teste automatizado

Esse mesmo arquivo, com o final `.feature`, pode virar teste automatizado com o Cucumber. Pra escrever em português, a primeira linha do arquivo avisa a língua. Sem ela, o Cucumber esperaria Given, When e Then, em inglês:

`criar-chamado.feature`

```gherkin
# language: pt
Funcionalidade: Criar chamado
```

E quando dois cenários têm os mesmos passos e só muda um valor, como o tamanho do título, não faz sentido escrever o mesmo cenário duas vezes. Pra isso existe o esquema do cenário, que escreve todos de uma vez. No curso, tudo isso vira um regressivo de verdade com Cypress.

---

Se quiser continuar daqui, o tutorial também tá no meu site, com botão de copiar em cada código: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/gherkin-dado-quando-entao/?origem=devto

E lá tem os outros tutoriais grátis e os meus cursos (Cypress, Playwright e Vida de QA): https://tsvini.github.io/flowdesk/vida-de-qa/?origem=devto
