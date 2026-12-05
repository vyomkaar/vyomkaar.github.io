"""Build the public site: copy each game's files into the site and add the public-only page headers.

Usage:  python tools/build.py            (from the site folder)
Copies ../games/01-chhaap into chhaap/, leaving out development files, then adds a strict
Content-Security-Policy to every HTML page of the game. Nothing else is changed.
"""
import pathlib, re, shutil, sys

SITE = pathlib.Path(__file__).resolve().parent.parent
GAMES = {'chhaap': SITE.parent / 'games' / '01-chhaap'}
SKIP = {'.git', '_dev', '.gitignore', 'README.md', '.wt', 'node_modules'}
KEEP_MD = {'CREDITS.md'}

CSP = ("default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; "
       "font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; "
       "worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'")


def ignore(folder, names):
    return [n for n in names if n in SKIP or (n.endswith('.md') and n not in KEEP_MD) or n.startswith('.env')]


def build():
    for slug, src in GAMES.items():
        if not (src / 'index.html').exists():
            sys.exit(f'missing game source: {src}')
        dst = SITE / slug
        if dst.exists():
            shutil.rmtree(dst)
        shutil.copytree(src, dst, ignore=ignore)
        for page in dst.rglob('*.html'):
            html = page.read_text(encoding='utf-8')
            if 'Content-Security-Policy' in html:
                continue
            tag = f'<meta http-equiv="Content-Security-Policy" content="{CSP}">'
            html, n = re.subn(r'(<meta charset="utf-8">\n)', r'\1' + tag + '\n', html, count=1)
            if not n:
                sys.exit(f'no charset meta in {page}')
            page.write_text(html, encoding='utf-8', newline='\n')
        files = sum(1 for p in dst.rglob('*') if p.is_file())
        print(f'{slug}: {files} files')


if __name__ == '__main__':
    build()
