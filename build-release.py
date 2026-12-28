"""Validate and package the problem.me v1.0 educational website.
Only the incident replay runs a pinned inline script. No pages accept editable input.
"""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import base64, json, hashlib, re, sys, zipfile
ROOT=Path(__file__).resolve().parent
VERSION='1.0'
class Page(HTMLParser):
    def __init__(self, source):
        super().__init__();self.ids=set();self.links=[];self.scripts=[];self.inputs=[];self.source=source
    def handle_starttag(self,tag,attrs):
        attrs=dict(attrs)
        if 'id' in attrs:
            assert attrs['id'] not in self.ids,f"{self.source}: duplicate id {attrs['id']}"
            self.ids.add(attrs['id'])
        for key in ('href','src'):
            if key in attrs:self.links.append(attrs[key])
        if tag in ('form','input','textarea','select'):self.inputs.append(tag)
        if tag=='script':self.scripts.append(attrs.get('src'))
        assert not any(k.startswith('on') for k in attrs),f"{self.source}: inline event handler"
files=sorted(p for p in ROOT.iterdir() if p.is_file() and p.suffix in ('.html','.css','.js','.ico','.jpg','.jpeg','.png','.svg','.webp'))
files+=sorted((ROOT/'articles').glob('*.html'))
files += [ROOT/'robots.txt', ROOT/'sitemap.xml']
files+=sorted(p for p in (ROOT/'assets').rglob('*') if p.is_file())
relative={p.relative_to(ROOT).as_posix() for p in files}
pages={}
for p in files:
    if p.suffix!='.html':continue
    source=p.read_text(encoding='utf-8')
    page=Page(p.relative_to(ROOT));page.feed(source);pages[p]=page
    assert not page.inputs,f'{p}: unexpected visitor input {page.inputs}'
    assert "connect-src 'none'" in source, f'{p}: outbound connections blocked'
    if p == ROOT/'replay.html':
        assert page.scripts == [None], 'Replay requires one inline script'
        code=source.split('<script>')[1].split('</script>')[0]
        digest=base64.b64encode(hashlib.sha256(code.encode()).digest()).decode()
        assert f"script-src 'sha256-{digest}';" in source, 'Replay script must match its CSP'
    else:
        assert '<button' not in source.lower() and not page.scripts, f'{p}: no buttons or scripts on reading pages'
        assert "script-src 'none'" in source, f'{p}: missing script restriction'
assert (ROOT/'index.html').read_text().find('name="application-version" content="'+VERSION+'"')>=0
assert not list(ROOT.glob('*.js')), 'Application JavaScript must not be published'
PUBLIC_PAGES={'index.html','problem.html','replay.html','techniques.html','5-whys.html','fishbone.html','pareto.html','comparison.html',
 'explore.html','foundations.html','choose-method.html','professional-cases.html','practice.html','glossary.html',
 'evidence-lab.html','lab-signin.html','lab-warehouse.html','lab-migration.html','special-investigation-3sat.html',
 'features.html','privacy.html','404.html','academy.html','kepner-tregoe.html'}
assert {p.name for p in ROOT.glob('*.html')} == PUBLIC_PAGES, 'Unexpected public HTML page or missing learning route'
links=0
for p in files:
    refs=list(pages[p].links) if p in pages else []
    if p.suffix=='.css':
        refs+=re.findall(r"url\([\'\"]?([^\)\'\"]+)",p.read_text(encoding='utf-8'))
    for ref in refs:
        url=urlsplit(ref)
        if url.scheme or url.netloc or ref.startswith('data:'):continue
        target=(ROOT/unquote(url.path).lstrip('/') if url.path.startswith('/') else p.parent/unquote(url.path)).resolve() if url.path else p
        assert target.is_file(),f"{p.relative_to(ROOT)}: broken ref {ref}"
        assert target.relative_to(ROOT).as_posix() in relative,f'{p.name}: omitted asset {ref}'
        if url.fragment and target in pages:
            assert unquote(url.fragment) in pages[target].ids,f'{p.relative_to(ROOT)}: missing anchor {ref}'
        links+=1
print(f'PASS v{VERSION} static pages={len(pages)}; files={len(files)}; local references={links}; zero editable controls')
if '--check' not in sys.argv:
    archive=ROOT.parent/f'problem-me-v{VERSION}.zip'
    with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED) as z:
        for p in files:z.write(p,p.relative_to(ROOT))
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
        assert set(z.namelist())==relative
    print(f'PASS {archive.name} sha256={hashlib.sha256(archive.read_bytes()).hexdigest()}')
