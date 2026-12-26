import argparse
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from .content import PLATFORMS, caption, catalog
from .media import render
from .publish import Ledger, configure, publish, resolve
from .providers import Direct, DeliveryError
from .studio import export_studio
from .landing import export_instagram_landing


def config_for(root):
    config = json.loads((root / "social/config.json").read_text())
    if set(config["platforms"]) != set(PLATFORMS):
        raise ValueError("platformsには指定された6つのSNSを設定してください")
    if not 1 <= config["max_articles_per_run"] <= 20:
        raise ValueError("max_articles_per_runは1〜20です")
    return config


def ledger_for(config):
    return Ledger(os.environ.get("GITHUB_REPOSITORY"), os.environ.get("GITHUB_TOKEN"), config["site_url"])


# Only superseded variants. Keep Git originals and all current media URLs.
ARCHIVED_ARTWORK = frozenset({
    "articles/seiko-lukia-liberty-limited-2026/lukia-liberty-concept-detail-v4.png",
    "articles/seiko-lukia-liberty-limited-2026/lukia-liberty-concept-hero-v4.png",
    "assets/images/articles/oceanus-ocw-p3000/detail-v5.png",
    "assets/images/coming-soon-digger-v1.png",
    "assets/images/coming-soon-guide-v4.svg",
    "assets/images/coming-soon-guide-v5.svg",
    "assets/images/coming-soon-guide-v6.svg",
    "assets/images/coming-soon-pattern-1.png",
    "assets/images/coming-soon-pattern-2.png",
    "assets/images/coming-soon-pattern-3.png",
    "assets/images/coming-soon-pattern-4.png",
    "assets/images/coming-soon-pattern-5.png",
})


def copy_site(root, out):
    from .r2_photos import exclusions
    offloaded = exclusions(root)
    excluded = {".git", ".github", ".openai", ".social", "scripts", "tests", "docs", "records", "social", "_social_media", "wordpress-published"}
    names = subprocess.check_output(["git", "ls-files", "-z"], cwd=root).decode().split("\0")
    for name in names:
        if name in ARCHIVED_ARTWORK or name in offloaded:
            continue
        # Keep the original in Git for rollback, but serve this clip through YouTube.
        if name == "articles/soufuren-kyoto-shichijo-omiya/soufuren-yakisoba-cooking.mp4":
            continue
        public_products = name.startswith("social/products/")
        if not name or (Path(name).parts[0] in excluded and not public_products) or name.endswith((".md", ".py", ".ps1")):
            continue
        source = root / name
        if source.is_symlink():
            raise ValueError(f"公開対象にシンボリックリンクがあります: {name}")
        if source.is_file():
            target = out / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, target)
    (out / ".nojekyll").touch()


def wait_for_release(site_url, commit, attempts=12, delay=10):
    """Wait for the just-deployed Pages artifact to reach the custom domain."""
    last_error = None
    marker_url = site_url + "/social-release.json?commit=" + commit
    for attempt in range(attempts):
        try:
            request = urllib.request.Request(marker_url, headers={
                "Cache-Control": "no-cache",
                "Pragma": "no-cache",
                "User-Agent": "robu-social/2",
            })
            with urllib.request.urlopen(request, timeout=30) as response:
                release = json.load(response)
            if release.get("commit") == commit:
                return
            last_error = DeliveryError("公開済みのコミットがまだ更新されていません")
        except (urllib.error.URLError, json.JSONDecodeError, OSError) as error:
            last_error = error
        if attempt + 1 < attempts:
            time.sleep(delay)
    raise DeliveryError("公開内容の反映を確認できません。SNS送信は行っていません") from last_error


def wait_for_media(articles, attempts=12, delay=10):
    """Wait for freshly deployed social images and give remote fetchers a unique URL."""
    for article in articles:
        image_url = article.get("image_url", "")
        media_hash = article.get("media_hash", "")
        if not image_url or not media_hash:
            raise DeliveryError("SNS画像の公開情報が不足しています。SNS送信は行っていません")
        separator = "&" if "?" in image_url else "?"
        article["image_url"] = f"{image_url}{separator}v={media_hash}"
        last_error = None
        for attempt in range(attempts):
            try:
                request = urllib.request.Request(article["image_url"], headers={
                    "Cache-Control": "no-cache",
                    "Pragma": "no-cache",
                    "User-Agent": "robu-social/2",
                })
                with urllib.request.urlopen(request, timeout=30) as response:
                    content_type = response.headers.get_content_type()
                    response.read(1)
                if content_type.startswith("image/"):
                    break
                last_error = DeliveryError("SNS画像がまだ公開されていません")
            except (urllib.error.URLError, OSError) as error:
                last_error = error
            if attempt + 1 < attempts:
                time.sleep(delay)
        else:
            raise DeliveryError("SNS画像の反映を確認できません。SNS送信は行っていません") from last_error


def select_articles(articles, excluded, preview_article=None, only_article=None):
    """Return exactly the approved article for scoped delivery, or the normal pending set."""
    if only_article:
        selected = [a for a in articles if a["id"] == only_article and a["id"] not in excluded]
        if len(selected) != 1:
            raise ValueError("一記事限定投稿の対象が存在しないか、既に投稿対象外です")
        return selected
    return [a for a in articles if a["id"] not in excluded or a["id"] == preview_article]


def main():
    parser = argparse.ArgumentParser(description="Robu 投稿アプリ — 無料の投稿準備と公式APIでの直接投稿")
    parser.add_argument("command", choices=["catalog", "build", "initialize", "connect", "check", "publish", "resolve"])
    parser.add_argument("--root", type=Path, default=Path("."))
    parser.add_argument("--out", type=Path, default=Path("_site"))
    parser.add_argument("--plan", type=Path, default=Path("_social/plan.json"))
    parser.add_argument("--preview-article", help="プレビュー用。既存記事を1本指定（送信しません）")
    parser.add_argument("--only-article", help="一記事限定公開用。投稿対象の記事フォルダ名を1本だけ指定")
    parser.add_argument("--ledger", action="store_true", help="GitHubの初期化済み投稿記録を使用")
    parser.add_argument("--exclude-current", action="store_true", help="connect時、既存の接続先も現在の記事を除外して再開")
    parser.add_argument("--key")
    parser.add_argument("--outcome", choices=["published", "retry"])
    parser.add_argument("--post-id", default="")
    parser.add_argument(
        "--deployment-confirmed",
        action="store_true",
        help="同じActions実行のdeploy成功を公開確認として使用する（一記事限定投稿用）",
    )
    args = parser.parse_args()
    root = args.root.resolve()
    config = config_for(root)
    if args.command == "catalog":
        print(json.dumps(catalog(root, config), ensure_ascii=False, indent=2))
    elif args.command == "initialize":
        articles = catalog(root, config)
        head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root).decode().strip()
        ledger_for(config).initialize([a["id"] for a in articles], head)
        print(f"{len(articles)}本の既存記事を対象外として初期化しました。SNSへの投稿はありません。")
    elif args.command == "connect":
        configure(ledger_for(config), catalog(root, config), Direct(), args.exclude_current)
    elif args.command == "check":
        print(json.dumps(Direct().check(), ensure_ascii=False, indent=2))
    elif args.command == "build":
        articles = catalog(root, config)
        state = None
        if args.ledger:
            state = ledger_for(config).load()
            excluded = set(state["excluded"])
        else:
            excluded = set(json.loads((root / "social/baseline.json").read_text())["excluded"])
        selected = select_articles(articles, excluded, args.preview_article, args.only_article)
        if args.preview_article and not any(a["id"] == args.preview_article for a in articles):
            raise ValueError("プレビュー記事が存在しないか、下書き／未来日です")
        out = args.out.resolve()
        if out == root or root.is_relative_to(out):
            raise ValueError("出力先には専用サブフォルダを指定してください")
        out.mkdir(parents=True, exist_ok=True)
        copy_site(root, out)
        export_instagram_landing(out, articles, config, state=state, featured_article=args.only_article)
        plan = [render(root, a, out, config) for a in selected]
        # Marker ties publishing to this exact deployed commit; prevents stale/manual sends.
        head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root).decode().strip()
        (out / "social-release.json").write_text(json.dumps({"commit": head}), encoding="utf-8")
        args.plan.parent.mkdir(parents=True, exist_ok=True)
        args.plan.write_text(json.dumps({"commit": head, "articles": plan}, ensure_ascii=False, indent=2), encoding="utf-8")
        previews = [{"article": a["id"], "posts": {p: caption(a, p) for p in PLATFORMS}} for a in plan]
        (args.plan.parent / "captions.json").write_text(json.dumps(previews, ensure_ascii=False, indent=2), encoding="utf-8")
        export_studio(root, out, sorted(plan, key=lambda a: (a.get("published", ""), a["id"]), reverse=True)[:30],
                      config, state=state, preview=not args.ledger)
        print(f"{len(articles)}記事を検出、{len(plan)}記事分のSNS素材を用意しました。")
    elif args.command == "publish":
        plan = json.loads(args.plan.read_text())
        if not args.deployment_confirmed:
            wait_for_release(config["site_url"], plan["commit"])
        wait_for_media(plan["articles"])
        publish(plan["articles"], config, ledger_for(config), Direct())
    elif args.command == "resolve":
        if not args.key or not args.outcome:
            raise ValueError("--keyと--outcomeが必要です")
        resolve(ledger_for(config), args.key, args.outcome, args.post_id)


if __name__ == "__main__":
    try:
        main()
    except (DeliveryError, ValueError) as e:
        print(str(e), file=sys.stderr)
        sys.exit(1)
    except Exception as e:
        # Credentials and remote response bodies must never leak into public Actions logs.
        print(f"処理に失敗しました（{type(e).__name__}）。接続・設定・素材を確認してください。", file=sys.stderr)
        sys.exit(1)
