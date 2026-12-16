"""Build the public site: copy each game's files into the site and add the public-only page headers.

Usage:  python tools/build.py [game ...]   (from the site folder; no names rebuilds every game)
Copies each game (../games/01-chhaap into chhaap/, ../games/02-bhaada into bhaada/), leaving out development files, then adds a strict
Content-Security-Policy to every HTML page of the game, and stamps each local script and stylesheet link
with a short hash of the file (style.css?v=1a2b3c4d). A new page then asks for new files by name, so no cache
between the site and the player (the CDN's or the browser's) can hand out half old, half new.

Games listed in VERSIONED go further (Chhaap and Bhaada):
- their scripts and stylesheets are minified with esbuild, when the game has it installed (npm install in the game);
- every module import is stamped too, so the whole module graph has versioned names. The physics engine
  (js/vendor) is stamped by its own hash, so it stays cached across updates. The game's own modules import
  each other in a cycle, so they share one stamp: the hash of all of them together. A game of plain scripts
  that import nothing (Chhaap) keeps one stamp per file, so an update fetches only the files that changed;
- the offline worker's file list is stamped the same way, and its cache is named after the build, so a new
  version installs a new worker. The worker serves stamped files from its cache without asking the network.
"""
import hashlib, pathlib, re, shutil, subprocess, sys

SITE = pathlib.Path(__file__).resolve().parent.parent
GAMES = {'chhaap': SITE.parent / 'games' / '01-chhaap', 'bhaada': SITE.parent / 'games' / '02-bhaada'}
SKIP = {'.git', '.claude', '_dev', '.gitignore', 'README.md', '.wt', 'node_modules', 'showcase-video', 'skills-lock.json', 'package.json',
        'package-lock.json', 'tools'}
VERSIONED = {'chhaap', 'bhaada'}
LIMIT = 20 * 1024 * 1024   # a game is a few megabytes; anything bigger means a development folder slipped in
KEEP_MD = {'CREDITS.md'}

CSP = ("default-src 'self'; script-src 'self'; style-src 'self'; "
       "font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; "
       "worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'")
# Per game, extra sources: both games count plays with GoatCounter, an image request to this one address.
CSP_EXTRA = {'chhaap': {'img-src': 'https://vyomkaar.goatcounter.com/count'},
             'bhaada': {'img-src': 'https://vyomkaar.goatcounter.com/count'}}


def csp_for(slug):
    out = CSP
    for directive, src in CSP_EXTRA.get(slug, {}).items():
        out = re.sub(rf"({directive} [^;]*)", rf"\1 {src}", out, count=1)
    return out


def ignore(folder, names):
    return [n for n in names if n in SKIP or (n.endswith('.md') and n not in KEEP_MD) or n.startswith('.env')]


def h8(b):
    return hashlib.sha256(b).hexdigest()[:8]


def stamp(page, html, vmap=None):
    """Add ?v=<hash of the file> to every local .js, .mjs and .css link in a page (or its version from vmap)."""
    def sub(m):
        attr, url = m.group(1), m.group(2)
        f = (page.parent / url).resolve()
        if not f.is_file():
            sys.exit(f'{page}: links to missing {url}')
        v = (vmap or {}).get(f) or h8(f.read_bytes())
        return f'{attr}="{url}?v={v}"'
    return re.sub(r'(src|href)="(?!https?:|//|data:)([^"?#]+\.(?:m?js|css))"', sub, html)


IMPORT = re.compile(r"""((?:\bfrom|\bimport)\s*\(?\s*['"])(\.{1,2}/[^'"?]+\.m?js)(['"])""")


def minify(src, dst):
    """Minify the copied scripts and stylesheets in place, with the game's own esbuild (skipped if not installed)."""
    tool = src / 'node_modules' / 'esbuild' / 'bin' / 'esbuild'
    if not tool.exists():
        print(f'  {dst.name}: esbuild not installed in the game, so files are not minified (npm install in {src})')
        return
    files = [str(p.relative_to(dst)) for p in dst.rglob('*') if p.suffix in ('.js', '.mjs', '.css') and p.name != 'sw.js']
    before = sum((dst / f).stat().st_size for f in files)
    opts = ['--minify', '--keep-names', '--charset=utf8', '--legal-comments=inline', '--allow-overwrite', '--log-level=warning']
    js = [f for f in files if f.endswith('.js')]
    # Plain scripts (Chhaap) share one global scope: each is wrapped in its own arrow function, or the helpers
    # esbuild adds at the top of every file (var d = ...) would overwrite each other between files. (Not
    # --format=iife: that reads a file's `typeof module` check as CommonJS and changes what the file exports.)
    plain = js and not any(IMPORT.search((dst / f).read_text(encoding='utf-8')) for f in js)
    run = lambda names, *more: names and subprocess.run(['node', str(tool), *names, *opts, *more, '--outdir=.', '--outbase=.'], cwd=dst, check=True)
    run(js, *(['--banner:js=(()=>{', '--footer:js=})();'] if plain else []))
    run([f for f in files if f.endswith('.css')])
    # esbuild names its output .js, so an .mjs file is written to its own name one at a time
    for f in (f for f in files if f.endswith('.mjs')):
        subprocess.run(['node', str(tool), f, *opts, f'--outfile={f}'], cwd=dst, check=True)
    after = sum((dst / f).stat().st_size for f in files)
    print(f'  {dst.name}: minified {len(files)} files, {before // 1024} KB to {after // 1024} KB')


def version_modules(dst):
    """Stamp every module import; returns {file: version} for the pages and the worker."""
    js = dst / 'js'
    vendor = {p.resolve(): h8(p.read_bytes()) for p in (js / 'vendor').rglob('*.mjs')} if (js / 'vendor').is_dir() else {}
    mods = sorted(p.resolve() for p in js.rglob('*.js') if 'vendor' not in p.parts)
    if not any(IMPORT.search(p.read_text(encoding='utf-8')) for p in mods):   # plain scripts: each file its own stamp
        return {**vendor, **{p: h8(p.read_bytes()) for p in mods}}
    def rewrite(p, game_v):
        def sub(m):
            f = (p.parent / m.group(2)).resolve()
            if not f.is_file():
                sys.exit(f'{p}: imports missing {m.group(2)}')
            v = vendor.get(f) or game_v
            return f'{m.group(1)}{m.group(2)}?v={v}{m.group(3)}' if v else m.group(0)
        return IMPORT.sub(sub, p.read_text(encoding='utf-8'))
    # first with only the vendor stamps in place: the hash of all modules together is the game's stamp
    texts = {p: rewrite(p, None) for p in mods}
    game_v = h8(''.join(f'{p.name}\n{texts[p]}' for p in mods).encode())
    for p in mods:
        p.write_text(rewrite(p, game_v), encoding='utf-8', newline='\n')
    return {**vendor, **{p: game_v for p in mods}}


def check_lists(dst):
    """Every module must be in the worker's list (or it is missing offline after an update) and, on a page that
    preloads its modules, preloaded too. Checked before anything is stamped; stops the build with the names."""
    mods = sorted(p.relative_to(dst).as_posix() for p in dst.rglob('*') if p.suffix in ('.js', '.mjs') and p.name != 'sw.js')
    sw = dst / 'sw.js'
    if sw.exists():
        listed = set(re.findall(r"'([\w./-]+\.(?:m?js|css))'", sw.read_text(encoding='utf-8')))
        if missing := [m for m in mods if m not in listed]:
            sys.exit(f'{dst.name}: add to the FILES list in sw.js, or it is not stored for offline play: {missing}')
    page = dst / 'index.html'
    html = page.read_text(encoding='utf-8')
    pre = set(re.findall(r'rel="modulepreload" href="([^"?]+)', html)) | set(re.findall(r'<script[^>]+src="([^"?]+)', html))
    if any('modulepreload' in l for l in html.splitlines()):
        if missing := [m for m in mods if m.startswith('js/') and m not in pre]:
            sys.exit(f'{dst.name}: add a <link rel="modulepreload"> in index.html for {missing}')


def stamp_worker(dst, vmap):
    """Stamp the offline worker's file list and name its cache after this build."""
    sw = dst / 'sw.js'
    if not sw.exists():
        return
    text = sw.read_text(encoding='utf-8')
    def sub(m):
        f = (dst / m.group(1)).resolve()
        return f"'{m.group(1)}?v={vmap.get(f) or h8(f.read_bytes())}'" if f.is_file() else m.group(0)
    text = re.sub(r"'([\w./-]+\.(?:m?js|css))'", sub, text)
    build_v = h8(''.join(sorted(f'{f.name}{v}' for f, v in vmap.items())).encode() + text.encode())
    text, n = re.subn(r"const CACHE = '([a-z]+)-[^']*';", rf"const CACHE = '\1-{build_v}';", text, count=1)
    if not n:
        sys.exit(f'{sw}: no CACHE name to stamp')
    sw.write_text(text, encoding='utf-8', newline='\n')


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
        vmap = {}
        if slug in VERSIONED:
            check_lists(dst)
            minify(src, dst)
            vmap = version_modules(dst)
            for css in dst.rglob('*.css'):
                vmap[css.resolve()] = h8(css.read_bytes())
            stamp_worker(dst, vmap)
        for page in dst.rglob('*.html'):
            html = page.read_text(encoding='utf-8')
            if 'Content-Security-Policy' not in html:
                tag = f'<meta http-equiv="Content-Security-Policy" content="{csp_for(slug)}">'
                html, n = re.subn(r'(<meta charset="utf-8">\n)', r'\1' + tag + '\n', html, count=1)
                if not n:
                    sys.exit(f'no charset meta in {page}')
            html = stamp(page, html, vmap)
            page.write_text(html, encoding='utf-8', newline='\n')
        files = sum(1 for p in dst.rglob('*') if p.is_file())
        print(f'{slug}: {files} files')


if __name__ == '__main__':
    build(sys.argv[1:] or None)   # python tools/build.py bhaada: rebuild one game and leave the others as released
