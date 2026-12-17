---
title: "Reteste e teste de regressão: qual a diferença e quais cenários rodar"
published: true
description: "O reteste prova que o bug sumiu. A regressão prova que o resto continua de pé. Como escolher os cenários com análise de impacto."
tags: testing, qa, braziliandevs, beginners
canonical_url: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/reteste-e-regressao/
cover_image: https://tsvini.github.io/flowdesk/vida-de-qa/img/udemy_capa2.jpg
---

*Esse tutorial é baseado nos episódios 10, 11 e 12 do meu curso Vida de QA.*

A dev corrigiu os bugs e o reteste passou. Já pode subir? Ainda não dá pra saber. O reteste prova que o bug sumiu. A regressão prova que o resto continua de pé.

## Reteste: o bug sumiu mesmo?

No curso, a dev corrigiu dois bugs: o título só com espaços, que era aceito, e o anexo de exatamente 5 MB, que era recusado. A correção entrou na Sprint 15.

A primeira regra do reteste: **teste na versão certa**. Se a correção entrou na Sprint 15, retestar na 14 não prova nada.

A segunda: comece pelos passos do report e depois teste as variações do mesmo bug. No título:

- Só espaços no título, igual ao report: tem que aparecer "Título é obrigatório".
- Um espaço só: tem que recusar também.
- Um título de verdade, com espaço antes do texto: tem que ser aceito. Senão, a correção quebrou o que funcionava.

E limite tem dois lados. Se o arquivo de 5 MB agora entra, o de 5,1 MB ainda tem que ser recusado.

No fim, registre o reteste com a versão, os prints e um comentário dizendo quais variações você testou além dos passos.

## Por onde começar?

No quadro do time tem duas histórias novas em "A fazer" e os dois bugs corrigidos em "Pronto pra QA". Por onde você começa?

- **A)** Pelas histórias novas, que ainda nem começaram.
- **B)** Pelos dois bugs em Pronto pra QA.
- **C)** Espera a daily de amanhã pra perguntar o que fazer.

> **Ver a resposta**
>
> É a B. O que trava alguém vem primeiro: a dev e a versão nova estão esperando esse reteste. Depois vem o que afeta cliente, e por último o trabalho novo, que ninguém está esperando. E esperar a daily é deixar o time parado um dia inteiro.

## Regressão: o sistema andou pra trás

Pra corrigir, a dev mexeu no código. E código mexido pode quebrar uma coisa que funcionava. Isso tem nome: regressão.

O teste que procura isso é o teste de regressão: rodar de novo, na versão nova, cenários que já tinham passado.

## Quais cenários entram?

O plano tem nove cenários, e a release é sexta. O que você roda?

- **A)** Só os dois que falharam.
- **B)** Os nove, sempre, do zero.
- **C)** Os que encostam no que a dev mexeu, mais o caminho feliz.

> **Ver a resposta**
>
> É a C. Só os que falharam é o reteste de novo, e a regressão mora justamente no que passou. E rodar tudo sempre funciona com nove cenários. Com novecentos, você não termina nunca.

O jeito de escolher tem nome: **análise de impacto**. Você pergunta o que mudou e procura tudo o que encosta nisso.

A dev mexeu em duas coisas: a validação do título e o limite do anexo. Então entram os cenários do título (sem título, 100 caracteres, 101 caracteres e só espaços) e os três do anexo. A descrição ninguém tocou, então esse cenário fica de fora. E o caminho feliz entra sempre: se ele quebrar, nada mais importa. Oito cenários em vez de nove.

Num sistema de verdade, com centenas de cenários, essa escolha é a diferença entre um dia e uma semana. Isso vale pra regressão manual, em que cada cenário leva tempo na mão. Na automatizada, o robô roda todos os cenários automatizados, toda vez. E cada empresa roda do seu jeito: o que vale levar daqui é o raciocínio.

## 3 erros ao montar a regressão

### 1. Escolher pelo que você acha

"O anexo não tem nada a ver com o título." Será? Pergunte pra dev o que ela mexeu. Ela sabe, você não.

### 2. Deixar o caminho feliz de fora

Sempre passou não quer dizer que vai passar hoje.

### 3. Não anotar em que versão rodou

Uma semana depois, alguém pergunta: isso foi testado? Foi, mas em qual versão? Cada rodada de testes fica separada, com a versão e a data.

## Quando a regressão acha um bug

Na rodada 2, o cenário do título com exatamente 100 caracteres, que tinha passado na Sprint 14, agora é recusado: "Título deve ter até 100 caracteres". O contador mostra 100 de 100.

Antes de reportar, confirme a fronteira. Com 99 caracteres, o chamado é criado. Agora você sabe exatamente o que quebrou: o limite caiu de 100 pra 99. Com a fronteira exata no report, a dev acha o problema em minutos.

No report, a parte que mais ajuda a dev: **é regressão**. Funcionava na Sprint 14 e quebrou na 15. Com isso, ela procura só no que mudou entre as duas versões.

E o cenário do 101º caractere depende desse limite, que acabou de quebrar. Qualquer resultado agora não prova nada. Ele fica **bloqueado**. Bloqueado não é falha, nem preguiça: é um aviso de que o cenário volta quando o bug for corrigido.

## Avisar quem decide

Falta contar pra quem decide a release. Nada de "acho que tem problema": diga o fato, o impacto e a recomendação. Algo assim:

`mensagem pra product manager`

```text
A regressão achou um bug no título, já está no BUG-03.
Não recomendo subir a Sprint 15 assim.
```

Repara: você não disse que nunca sobe. Disse o que achou e o que recomenda, e a decisão ficou com quem decide, com informação na mão.

---

Se quiser continuar daqui, o tutorial também tá no meu site, com botão de copiar em cada código: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/reteste-e-regressao/?origem=devto

E lá tem os outros tutoriais grátis e os meus cursos (Cypress, Playwright e Vida de QA): https://tsvini.github.io/flowdesk/vida-de-qa/?origem=devto
