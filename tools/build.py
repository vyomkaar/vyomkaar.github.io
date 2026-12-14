"""Build the public site: copy each game's files into the site and add the public-only page headers.

Usage:  python tools/build.py [game ...]   (from the site folder; no names rebuilds every game)
Copies each game (../games/01-chhaap into chhaap/, ../games/02-bhaada into bhaada/), leaving out development files, then adds a strict
Content-Security-Policy to every HTML page of the game, and stamps each local script and stylesheet link
with a short hash of the file (style.css?v=1a2b3c4d). A new page then asks for new files by name, so no cache
between the site and the player (the CDN's or the browser's) can hand out half old, half new.
"""
import hashlib, pathlib, re, shutil, sys

SITE = pathlib.Path(__file__).resolve().parent.parent
GAMES = {'chhaap': SITE.parent / 'games' / '01-chhaap', 'bhaada': SITE.parent / 'games' / '02-bhaada'}
SKIP = {'.git', '.claude', '_dev', '.gitignore', 'README.md', '.wt', 'node_modules', 'showcase-video', 'skills-lock.json', 'package.json'}
LIMIT = 20 * 1024 * 1024   # a game is a few megabytes; anything bigger means a development folder slipped in
KEEP_MD = {'CREDITS.md'}

CSP = ("default-src 'self'; script-src 'self'; style-src 'self'; "
       "font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; "
       "worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'")


def ignore(folder, names):
    return [n for n in names if n in SKIP or (n.endswith('.md') and n not in KEEP_MD) or n.startswith('.env')]


def stamp(page, html):
    """Add ?v=<hash of the file> to every local .js and .css link in a page."""
    def sub(m):
        attr, url = m.group(1), m.group(2)
        f = (page.parent / url).resolve()
        if not f.is_file():
            sys.exit(f'{page}: links to missing {url}')
        return f'{attr}="{url}?v={hashlib.sha256(f.read_bytes()).hexdigest()[:8]}"'
    return re.sub(r'(src|href)="(?!https?:|//|data:)([^"?#]+\.(?:js|css))"', sub, html)


def build(only=None):
    for slug, src in GAMES.items():
        if only and slug not in only:
            continue
        if not (src / 'index.html').exists():
            sys.exit(f'missing game source: {src}')
        dst = SITE / slug
        size, big = 0, []
        for folder, dirs, names in __import__('os').walk(src):
            dirs[:] = [d for d in dirs if d not in ignore(folder, dirs)]
            for n in names:
                if n in ignore(folder, names): continue
                b = (pathlib.Path(folder) / n).stat().st_size; size += b
                if b > 2 * 1024 * 1024: big.append(f'{pathlib.Path(folder, n).relative_to(src)} ({b // 1024} KB)')
        if size > LIMIT:
            sys.exit(f'{slug}: {size // (1024 * 1024)} MB to copy, over the {LIMIT // (1024 * 1024)} MB limit; nothing was changed. Large files: {big[:8]}')
        if dst.exists():
            shutil.rmtree(dst)
        shutil.copytree(src, dst, ignore=ignore)
        for page in dst.rglob('*.html'):
            html = page.read_text(encoding='utf-8')
            if 'Content-Security-Policy' not in html:
                tag = f'<meta http-equiv="Content-Security-Policy" content="{CSP}">'
                html, n = re.subn(r'(<meta charset="utf-8">\n)', r'\1' + tag + '\n', html, count=1)
                if not n:
                    sys.exit(f'no charset meta in {page}')
            html = stamp(page, html)
            page.write_text(html, encoding='utf-8', newline='\n')
        files = sum(1 for p in dst.rglob('*') if p.is_file())
        print(f'{slug}: {files} files')


if __name__ == '__main__':
    build(sys.argv[1:] or None)   # python tools/build.py bhaada: rebuild one game and leave the others as released
