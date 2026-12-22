"""Agenda do canal Vini QA no YouTube (@viniqaoficial).

  python -m fabrica.viniqa            → sobe os vídeos da agenda que ainda não estão no canal, já agendados

Lê projetos/*/agenda.json ({"link_curso", "videos": [{"short", "data", "hora", "titulo", "legenda"}]}),
baixa o MP4 do release "videos" e sobe privado com data de publicação. Registro em publicados_viniqa.json.
Secret: YT_REFRESH_TOKEN_QA (mais YT_CLIENT_ID e YT_CLIENT_SECRET, os mesmos dos outros canais).
A cota da API é a mesma dos outros canais: o que não couber sobe na execução diária seguinte.
"""
import datetime as dt, glob, json, os, subprocess, tempfile

from .publicar import BRT, Cota, checar, nota
import requests

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REG = os.path.join(RAIZ, "publicados_viniqa.json")
CFG = os.path.join(RAIZ, "projetos", "viniqa.json")  # {"link_professor": "...", "comentario": "texto com {link}"}
ENV = "YT_REFRESH_TOKEN_QA"


def token():
    r = requests.post("https://oauth2.googleapis.com/token", data={
        "client_id": os.environ["YT_CLIENT_ID"], "client_secret": os.environ["YT_CLIENT_SECRET"],
        "refresh_token": os.environ[ENV], "grant_type": "refresh_token"}, timeout=30)
    if r.status_code != 200:
        raise SystemExit(f"Não consegui entrar no canal Vini QA ({r.status_code}): {r.text[:300]}. Confira o secret {ENV}.")
    return r.json()["access_token"]


def com_origem(url, origem):
    """marca de onde veio a visita (?origem=...), pro contador do site saber qual vídeo trouxe a pessoa"""
    if not origem or not url:
        return url
    return url + ("&" if "?" in url else "?") + "origem=" + origem


def descricao(item, link, cupom=None, ag=None, origem=None):
    """ag: a agenda inteira (opcional). Cada vídeo pode trocar o curso: item["link"], item["cupom"], item["curso_txt"].
    ag["site"]: link da página com todos os cursos. cupom["link_depois"]: link usado quando o cupom vence.
    origem: marca que vai no link do site (ex.: yt-viniqa_lote3-12)."""
    ag = ag or {}
    link = item.get("link") or link
    cupom = item.get("cupom", cupom)
    leg = item["legenda"]
    corpo, _, tags = leg.partition(" #")
    for fixo in ("Curso completo de Cypress do zero: link na bio.", "Link na bio.", "link na bio."):
        corpo = corpo.replace(fixo, "")
    corpo = corpo.strip()
    hoje = dt.date.today().isoformat()
    valendo = bool(cupom) and hoje < cupom["ate"]
    promo = f"{cupom['texto']}\n" if valendo else ""
    if cupom and not valendo and cupom.get("link_depois"):
        link = cupom["link_depois"]
    curso = item.get("curso_txt") or ag.get("curso_txt") or "Curso completo de Cypress pra quem tá começando do zero"
    site = ag.get("site")
    extra = f"\n\n🌐 Todos os meus cursos, com os cupons do mês:\n{com_origem(site, origem)}" if site and site != link else ""
    if site and link == site:
        link = com_origem(site, origem)
    return (f"{corpo}\n\n🎓 {curso}:\n{promo}{link}{extra}\n\n"
            f"Sou o Vinícius Torales, QA, e ensino testes automatizados do zero.\n\n#" + tags).strip()


def baixar(arq, pasta, midia=None):
    """o MP4 vem do release outros-videos, do release videos ou, se a agenda disser, de um branch do repositório custo-oculto-midia"""
    for tag in ("outros-videos", "videos"):
        if subprocess.run(["gh", "release", "download", tag, "-p", arq, "-D", pasta, "--clobber"]).returncode == 0:
            return
    if not midia:
        raise SystemExit(f"{arq} não está nos releases")
    r = requests.get(f"https://raw.githubusercontent.com/tsvini/custo-oculto-midia/{midia}/{arq}", timeout=600)
    r.raise_for_status()
    open(os.path.join(pasta, arq), "wb").write(r.content)


def tags_de(item):
    """as tags do vídeo saem das hashtags da legenda (Vida de QA e Playwright não ficam marcados como Cypress)"""
    hs = [w.lstrip("#") for w in item.get("legenda", "").split() if w.startswith("#") and len(w) > 1]
    return (hs + ["testes automatizados", "automação de testes"])[:12] if hs else None


def miniatura(tk, vid, arq, pasta, midia=None):
    """capa própria do vídeo (só vídeo longo). Se o YouTube recusar (canal sem verificação etc.), avisa e segue."""
    try:
        baixar(arq, pasta, midia)
        with open(os.path.join(pasta, arq), "rb") as f:
            r = requests.post(f"https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId={vid}",
                              headers={"Authorization": f"Bearer {tk}", "Content-Type": "image/jpeg"}, data=f.read(), timeout=120)
        if r.status_code not in (200, 201):
            nota("Vini QA", f"capa de {vid} não entrou: {r.status_code} {r.text[:200]}", "warning")
    except Exception as e:
        nota("Vini QA", f"capa de {vid} não entrou: {str(e)[:200]}", "warning")


def subir(tk, path, titulo, desc, quando, tags=None):
    corpo = {"snippet": {"title": titulo[:100], "description": desc, "categoryId": "27", "defaultLanguage": "pt-BR", "defaultAudioLanguage": "pt-BR",
                         "tags": tags or ["cypress", "qa", "testes automatizados", "automação de testes", "curso de cypress"]},
             "status": {"privacyStatus": "private", "publishAt": quando.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z"),
                        "selfDeclaredMadeForKids": False, "containsSyntheticMedia": False}}
    tam = os.path.getsize(path)
    r = checar(requests.post("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
                             headers={"Authorization": f"Bearer {tk}", "Content-Type": "application/json; charset=UTF-8",
                                      "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": str(tam)},
                             data=json.dumps(corpo), timeout=60), "iniciar envio")
    with open(path, "rb") as f:
        r = checar(requests.put(r.headers["Location"], headers={"Authorization": f"Bearer {tk}", "Content-Type": "video/mp4",
                                                                "Content-Length": str(tam)}, data=f, timeout=3600), "enviar vídeo")
    return r.json()["id"]


def atualizar_descricoes(tk_fn, reg):
    """vídeo já no canal com a descrição antiga (link ou cupom mudou na agenda): troca só a descrição"""
    agendas = {}
    for ag in glob.glob(os.path.join(RAIZ, "projetos", "*", "agenda.json")):
        a = json.load(open(ag, encoding="utf8")); slug = os.path.basename(os.path.dirname(ag)).replace("-", "_")
        for it in a["videos"]:
            agendas[it.get("arquivo") or f"{slug}_short{it['short']}.mp4"] = descricao(it, a["link_curso"], a.get("cupom"), a, f"yt-{slug}-{it['short']}")
    feitos = []; tk = None
    for r in reg:
        nova = agendas.get(r["arquivo"])
        if not nova or r.get("desc") == nova:
            continue
        tk = tk or tk_fn()
        h = {"Authorization": f"Bearer {tk}"}
        v = checar(requests.get("https://www.googleapis.com/youtube/v3/videos", params={"part": "snippet", "id": r["video_id"]}, headers=h, timeout=30), "ler vídeo").json()
        if not v.get("items"):
            continue
        sn = v["items"][0]["snippet"]; sn["description"] = nova
        checar(requests.put("https://www.googleapis.com/youtube/v3/videos?part=snippet", headers={**h, "Content-Type": "application/json"},
                            data=json.dumps({"id": r["video_id"], "snippet": {k: sn[k] for k in ("title", "description", "categoryId", "tags", "defaultLanguage", "defaultAudioLanguage") if k in sn}}), timeout=30), "atualizar descrição")
        r["desc"] = nova; feitos.append(r["titulo"])
        json.dump(reg, open(REG, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    return feitos


def comentar(tk_fn, reg):
    """Comenta em cada vídeo do canal, assim que ele fica público, o link da página de professor (texto aprovado pelo Vinícius em 10/11/2026)."""
    try:
        cfg = json.load(open(CFG, encoding="utf8"))
    except Exception:
        return []
    link = (cfg.get("link_professor") or "").strip()
    if not link:
        return []
    texto = cfg.get("comentario", "📌 Todos os meus cursos estão aqui: {link}").replace("{link}", link)
    agora = dt.datetime.now(BRT); feitos = []; tk = None
    for r in reg:
        if r.get("comentario") or dt.datetime.fromisoformat(r["publishAt"]) > agora:
            continue
        tk = tk or tk_fn(); H = {"Authorization": f"Bearer {tk}"}
        v = requests.get("https://www.googleapis.com/youtube/v3/videos", headers=H, params={"part": "status", "id": r["video_id"]}, timeout=30).json().get("items") or []
        if not v or v[0]["status"]["privacyStatus"] != "public":
            continue
        q = requests.post("https://www.googleapis.com/youtube/v3/commentThreads?part=snippet", headers=H, timeout=30,
                          json={"snippet": {"videoId": r["video_id"], "topLevelComment": {"snippet": {"textOriginal": texto}}}})
        if q.status_code in (200, 201):
            r["comentario"] = q.json()["id"]; feitos.append(r["titulo"])
            json.dump(reg, open(REG, "w", encoding="utf8"), ensure_ascii=False, indent=1)
        else:
            nota("Vini QA: comentário falhou", f"{r['titulo']}: {q.status_code} " + " ".join(q.text.split())[:300], "warning"); break
    return feitos

SITE_PL = "https://tsvini.github.io/flowdesk/vida-de-qa/?origem=yt-playlist"
PLAYLISTS = {
    "vqa": ("Vida de QA: o dia a dia de um QA",
            "Shorts e episódios do Vida de QA, o curso em formato de jogo onde você entra como estagiário no FlowDesk e vai até pleno, com Cypress.\n\nTodos os meus cursos, com os cupons do mês: " + SITE_PL),
    "cy": ("Cypress para Leigos: testes automatizados do zero",
           "Aulas e shorts do Cypress para Leigos, do primeiro teste ao CI/CD com GitHub Actions, pra quem nunca programou.\n\nTodos os meus cursos, com os cupons do mês: " + SITE_PL),
    "pw": ("Playwright para Leigos: testes automatizados do zero",
           "Aulas e shorts do Playwright para Leigos, explicadas linha por linha pra quem nunca programou.\n\nTodos os meus cursos, com os cupons do mês: " + SITE_PL),
    "ctfl": ("Vini vs Você: perguntas do CTFL 4.0",
             "Três perguntas de CTFL 4.0 por vídeo, com a resposta e o porquê. O simulado completo, de 40 questões, é grátis e em português: https://tsvini.github.io/flowdesk/vida-de-qa/ctfl/?origem=yt-playlist-ctfl\n\nSimulado independente, não é a prova oficial do ISTQB."),
    "lanc": ("Próximos cursos: Playwright Nível 2 e Vida de QA 2",
             "O que vem por aí. Deixa o seu e-mail no site pra ganhar um cupom no lançamento: " + SITE_PL),
}


def curso_de(link):
    l = link or ""
    if "udemy.com/course/vida-de-qa" in l:
        return "vqa"
    if "cypress-para-leigos" in l:
        return "cy"
    if "playwright-para-leigos" in l:
        return "pw"
    if "/vida-de-qa/ctfl/" in l:
        return "ctfl"
    if "tsvini.github.io" in l:
        return "lanc"
    return None


def playlists(tk_fn, reg):
    """deixa cada vídeo na playlist do curso dele (cria a playlist na primeira vez). Confere o que já está em cada playlist,
    então um vídeo que não entrou num dia entra no outro."""
    import time
    mapa = {}
    for ag in glob.glob(os.path.join(RAIZ, "projetos", "*", "agenda.json")):
        a = json.load(open(ag, encoding="utf8")); slug = os.path.basename(os.path.dirname(ag)).replace("-", "_")
        for it in a["videos"]:
            mapa[it.get("arquivo") or f"{slug}_short{it['short']}.mp4"] = curso_de(it.get("link") or a.get("link_curso"))
    todos = sorted([r for r in reg if mapa.get(r["arquivo"])], key=lambda r: r["publishAt"])
    if not todos:
        return []
    tk = tk_fn(); H = {"Authorization": f"Bearer {tk}"}
    ids, pagina = {}, None
    while True:
        q = checar(requests.get("https://www.googleapis.com/youtube/v3/playlists", headers=H, timeout=30,
                                params={"part": "snippet", "mine": "true", "maxResults": 50, **({"pageToken": pagina} if pagina else {})}), "ler playlists").json()
        for pl in q.get("items", []):
            ids[pl["snippet"]["title"]] = pl["id"]
        pagina = q.get("nextPageToken")
        if not pagina:
            break
    dentro = {}
    for titulo, _ in PLAYLISTS.values():
        dentro[titulo] = set(); pagina = None
        while titulo in ids:
            q = checar(requests.get("https://www.googleapis.com/youtube/v3/playlistItems", headers=H, timeout=30,
                                    params={"part": "contentDetails", "playlistId": ids[titulo], "maxResults": 50, **({"pageToken": pagina} if pagina else {})}), "ler playlist").json()
            dentro[titulo] |= {x["contentDetails"]["videoId"] for x in q.get("items", [])}
            pagina = q.get("nextPageToken")
            if not pagina:
                break
    feitos = []
    for r in todos:
        chave = mapa[r["arquivo"]]; titulo, desc = PLAYLISTS[chave]
        if r["video_id"] in dentro[titulo]:
            r["playlist"] = chave; continue
        if titulo not in ids:
            q = checar(requests.post("https://www.googleapis.com/youtube/v3/playlists?part=snippet,status", headers=H, timeout=30,
                                     json={"snippet": {"title": titulo, "description": desc, "defaultLanguage": "pt-BR"}, "status": {"privacyStatus": "public"}}), "criar playlist")
            ids[titulo] = q.json()["id"]
        for tentativa in range(3):
            q = requests.post("https://www.googleapis.com/youtube/v3/playlistItems?part=snippet", headers=H, timeout=30,
                              json={"snippet": {"playlistId": ids[titulo], "resourceId": {"kind": "youtube#video", "videoId": r["video_id"]}}})
            if q.status_code != 409:
                break
            time.sleep(3)  # 409 às vezes vem quando entram vários seguidos; tenta de novo
        if q.status_code == 409:
            nota("Vini QA: playlist", f"{r['titulo']} não entrou agora (409), tenta de novo amanhã", "warning"); continue
        checar(q, "pôr na playlist")
        dentro[titulo].add(r["video_id"]); r["playlist"] = chave; feitos.append(r["titulo"])
        json.dump(reg, open(REG, "w", encoding="utf8"), ensure_ascii=False, indent=1)
        time.sleep(0.5)
    return feitos

def main():
    if not os.environ.get(ENV, "").strip():
        nota("Vini QA", f"falta o secret {ENV}: nada subiu", "warning"); return
    try:
        reg = json.load(open(REG, encoding="utf8"))
    except Exception:
        reg = []
    feitos = {r["arquivo"] for r in reg}
    agora = dt.datetime.now(BRT); tk = None; ok = []
    try:
        for ag in sorted(glob.glob(os.path.join(RAIZ, "projetos", "*", "agenda.json"))):
            a = json.load(open(ag, encoding="utf8")); slug = os.path.basename(os.path.dirname(ag)).replace("-", "_")
            for it in a["videos"]:
                arq = it.get("arquivo") or f"{slug}_short{it['short']}.mp4"
                h, m = map(int, it.get("hora", "12:00").split(":"))
                quando = dt.datetime.fromisoformat(it["data"]).replace(hour=h, minute=m, tzinfo=BRT)
                if arq in feitos:
                    continue
                if quando < agora + dt.timedelta(hours=2):
                    nota("Vini QA", f"{arq} passou da data ({it['data']}) e não subiu", "warning"); continue
                tk = tk or token()
                with tempfile.TemporaryDirectory() as t:
                    baixar(arq, t, a.get("midia"))
                    desc = descricao(it, a["link_curso"], a.get("cupom"), a, f"yt-{slug}-{it['short']}")
                    vid = subir(tk, os.path.join(t, arq), it["titulo"], desc, quando, tags_de(it))
                    if it.get("miniatura"):
                        miniatura(tk, vid, it["miniatura"], t, a.get("midia"))
                reg.append({"arquivo": arq, "titulo": it["titulo"], "video_id": vid, "publishAt": quando.isoformat(), "desc": desc})
                json.dump(reg, open(REG, "w", encoding="utf8"), ensure_ascii=False, indent=1)
                ok.append(f"{it['titulo']} → {quando:%d/%m %Hh} (youtu.be/{vid})")
        cm = comentar(lambda: tk or token(), reg)
        if cm:
            ok.append(f"comentário com o link em {len(cm)} vídeo(s) (fixe no Studio)")
        at = atualizar_descricoes(lambda: tk or token(), reg)
        if at:
            ok.append(f"descrição nova em {len(at)} vídeo(s)")
        try:
            pl = playlists(lambda: tk or token(), reg)
            if pl:
                ok.append(f"{len(pl)} vídeo(s) nas playlists dos cursos")
        except Cota:
            raise
        except Exception as e:
            ok.append(f"playlists: {str(e)[:200]}")
    except Cota as e:
        ok.append(f"limite do YouTube: o resto sobe amanhã ({str(e)[:200]})")
    except Exception as e:
        ok.append(f"ERRO: {str(e)[:300]}")
    nota("Vini QA agendados", " | ".join(ok) if ok else "nada novo")
    open(os.path.join(RAIZ, "viniqa_status.txt"), "w", encoding="utf8").write(
        f"{dt.datetime.now(BRT):%d/%m %H:%M} · {len(reg)} no canal · " + (" | ".join(ok) if ok else "nada novo") + "\n")


if __name__ == "__main__":
    main()
