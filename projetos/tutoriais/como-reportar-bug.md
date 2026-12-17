---
title: "Como reportar um bug: as 5 partes de um bom report"
published: true
description: "Título, passos, esperado, obtido e evidência: o report que a dev consegue reproduzir sem te perguntar nada, com dois exemplos reais."
tags: testing, qa, braziliandevs, beginners
canonical_url: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/como-reportar-bug/
cover_image: https://tsvini.github.io/flowdesk/vida-de-qa/img/udemy_capa2.jpg
---

*Esse tutorial é baseado nos episódios 7 e 8 do meu curso Vida de QA.*

Achar o bug é metade do trabalho. A outra metade é reportar de um jeito que a dev consiga reproduzir sem te perguntar nada. Um bom report tem cinco partes, e todas cabem numa tela.

## Antes do bug: executar o cenário

Executar é simples de explicar. Você segue os passos do cenário, olha o que aconteceu e compara com o resultado esperado. Bateu: cenário aprovado. Não bateu: reprovado.

E reprovado não é opinião: você tem que mostrar onde está a diferença. Por isso, em todo cenário, aprovado ou não, tire um print da tela e guarde. Essa é a sua evidência. Se alguém perguntar "tem certeza?", é o print que responde.

## O cenário que falhou

No curso, o sistema é o FlowDesk, um sistema de chamados. O cenário 9 do plano testa um título só com espaços em branco. Você aperta a barra de espaço algumas vezes no título, preenche a descrição e clica em Criar chamado.

E o chamado é criado. Na lista, olha ele lá: sem título nenhum. O product owner já tinha respondido que isso não podia acontecer, e o sistema faz o contrário. Cenário reprovado. É bug.

## Achou o bug. E agora?

- **A)** Mandar no chat pra dev: "achei um bug no título".
- **B)** Abrir um bug com passos, esperado, obtido e evidência.
- **C)** Mudar o plano pra ele passar.

> **Ver a resposta**
>
> É a B. No chat, a mensagem some no meio das outras, e ninguém sabe como reproduzir. E mudar o plano pra ele passar é esconder o problema.

## As cinco partes de um bom bug

1. **Título:** o que acontece, e onde.
2. **Passos pra reproduzir:** numerados, do jeito que você fez.
3. **Resultado esperado:** o que devia acontecer.
4. **Resultado obtido:** o que aconteceu de verdade.
5. **Evidência:** o print que mostra o problema.

O bug do título fica assim:

`BUG-01`

```text
Título: Criar chamado aceita título só com espaços

Passos pra reproduzir:
  1. Abrir a tela Novo chamado
  2. Digitar só espaços no título
  3. Preencher a descrição
  4. Clicar em Criar chamado

Resultado esperado: aparece "Título é obrigatório" e o chamado não é criado
Resultado obtido: o chamado é criado sem título
Evidência: print do cenário 9
```

Repara que os passos e o esperado vêm direto do plano de testes. É o mesmo cenário, só que agora você mostra o que deu errado. Com um bug escrito assim, a dev não precisa te perguntar nada.

## O segundo bug: a borda do limite

O card diz que o anexo pode ter **até** 5 MB. Então um PDF de exatamente 5 MB tem que ser aceito. No teste, aparece a mensagem: "o arquivo passa do limite de 5 MB". Mas passa? Não. Cinco é o limite, e o card diz até.

O esperado era aceitar, e o sistema recusou. Mais um cenário reprovado, com print, e mais um bug:

`BUG-02`

```text
Título: Anexo de exatamente 5 MB é recusado

Resultado esperado: o anexo é aceito e o chamado é criado
Resultado obtido: aparece "o arquivo passa do limite de 5 MB"
Evidência: print do cenário 6
```

Esse bug só aparece pra quem testa exatamente na borda. É por isso que o plano tem um cenário com 5 MB cravados.

## Resumindo

- Todo cenário executado tem print, aprovado ou reprovado.
- Todo cenário que falhou vira um bug.
- Bug vai pro quadro do time, não pro chat.
- Título, passos, esperado, obtido e evidência: com as cinco partes, ninguém precisa te perguntar nada.

E depois que a dev corrige? Aí vem o reteste, e logo depois a regressão.

---

Se quiser continuar daqui, o tutorial também tá no meu site, com botão de copiar em cada código: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/como-reportar-bug/?origem=devto

E lá tem os outros tutoriais grátis e os meus cursos (Cypress, Playwright e Vida de QA): https://tsvini.github.io/flowdesk/vida-de-qa/?origem=devto
