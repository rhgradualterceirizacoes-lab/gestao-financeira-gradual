"""Gera o index.html (arquivo único) a partir dos módulos em src/.
Uso: python3 build.py
Não incorpora nenhuma planilha: a importação é feita pelo upload do arquivo .xlsx."""
from pathlib import Path
ROOT = Path(__file__).parent
SRC = ROOT / 'src'
ORDEM = ['core.js', 'cloud.js', 'ui.js', 'auth.js', 'calc.js', 'importer.js', 'importer_fin.js', 'modules.js', 'dialogs.js', 'views1.js', 'views2.js', 'views3.js', 'estoque.js', 'importer_est.js', 'exames.js', 'app.js']
html = (SRC / 'shell.html').read_text(encoding='utf-8')
css = (SRC / 'style.css').read_text(encoding='utf-8')
js = '\n'.join((SRC / f).read_text(encoding='utf-8') for f in ORDEM)
html = html.replace('/*__CSS__*/', css).replace('/*__DATA__*/', '').replace('/*__JS__*/', js)
(ROOT / 'index.html').write_text(html, encoding='utf-8')
print('index.html gerado:', len(html), 'caracteres')
