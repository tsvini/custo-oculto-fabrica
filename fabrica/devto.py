"""Posta os tutoriais grátis do site dos cursos no dev.to, um por semana, com o link canônico apontando pro site.
Os textos ficam em projetos/tutoriais/<slug>.md (já com o cabeçalho do dev.to). A chave fica no segredo DEVTO_API_KEY.
Sem a chave, não faz nada. Roda todo dia no publicar.yml: python -m fabrica.devto"""
import datetime as dt
import glob
import json
import os
import re
import sys

import requests

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PASTA = os.path.join(RAIZ, "projetos", "tutoriais")
REG = os.path.join(RAIZ, "publicados_devto.json")
STATUS = os.path.join(RAIZ, "devto_status.txt")
ORDEM = ["primeiro-teste-cypress", "primeiro-teste-playwright", "cicd-github-actions", "gherkin-dado-quando-entao",
         "plano-de-testes", "seletores-playwright", "ia-nos-testes", "auto-wait-playwright", "como-reportar-bug",
         "trace-viewer-playwright", "reteste-e-regressao", "teste-flaky", "teste-de-api-erros-cypress", "teste-de-acessibilidade"]
INTERVALO_DIAS = 7
API = "https://dev.to/api"


def aviso(msg, tipo="notice"):
    print(f"::{tipo} title=dev.to::{msg}")


def status(msg):
    agora = dt.datetime.now(dt.timezone(dt.timedelta(hours=-3))).strftime("%d/%m %H:%M")
    open(STATUS, "w", encoding="utf8").write(f"{agora} · {msg}\n")


def titulo_de(texto):
    m = re.search(r'^title:\s*"?(.*?)"?\s*$', texto, re.M)
    return m.group(1) if m else None


def main():
    chave = os.environ.get("DEVTO_API_KEY", "").strip()
    if not chave:
        aviso("sem a chave DEVTO_API_KEY, nada a fazer")
        return
    reg = json.load(open(REG, encoding="utf8")) if os.path.exists(REG) else []
    feitos = {r["slug"] for r in reg}
    if reg:
        ultimo = max(dt.datetime.fromisoformat(r["data"]) for r in reg)
        falta = INTERVALO_DIAS - (dt.datetime.now(dt.timezone.utc) - ultimo).days
        if falta > 0:
            status(f"{len(reg)} tutorial(is) no dev.to · próximo em {falta} dia(s)")
            return
    slugs = ORDEM + sorted(os.path.basename(p)[:-3] for p in glob.glob(os.path.join(PASTA, "*.md")) if os.path.basename(p)[:-3] not in ORDEM)
    prox = next((s for s in slugs if s not in feitos and os.path.exists(os.path.join(PASTA, s + ".md"))), None)
    if not prox:
        status(f"{len(reg)} tutorial(is) no dev.to · todos já postados")
        return
    texto = open(os.path.join(PASTA, prox + ".md"), encoding="utf8").read()
    H = {"api-key": chave, "Content-Type": "application/json", "Accept": "application/vnd.forem.api-v1+json",
         "User-Agent": "fabrica-vini-qa"}
    # não posta de novo se o artigo já existe (ex.: o registro não foi salvo na última vez)
    tit = titulo_de(texto)
    r = requests.get(f"{API}/articles/me/all?per_page=100", headers=H, timeout=30)
    if r.status_code == 401:
        aviso("a chave DEVTO_API_KEY foi recusada (401)", "error"); status("chave recusada pelo dev.to"); sys.exit(1)
    r.raise_for_status()
    ja = next((a for a in r.json() if a.get("title") == tit), None)
    if ja:
        art = ja
    else:
        r = requests.post(f"{API}/articles", headers=H, json={"article": {"body_markdown": texto}}, timeout=60)
        if r.status_code >= 300:
            aviso(f"falhou ao postar {prox}: {r.status_code} {r.text[:200]}", "error"); status(f"falhou ao postar {prox}"); sys.exit(1)
        art = r.json()
    reg.append({"slug": prox, "id": art["id"], "url": art.get("url"), "data": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")})
    json.dump(reg, open(REG, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    status(f"{len(reg)} tutorial(is) no dev.to · último: {art.get('url')}")
    aviso(f"postado: {art.get('url')}")


if __name__ == "__main__":
    main()
