"""Compare the converter's semantic output with JSON Markdown specification examples."""
from collections import Counter
from html.parser import HTMLParser
import json
from pathlib import Path
import subprocess
import re
import sys
from urllib.parse import unquote

# Compare visible text and selected structural signals, not serialized HTML.
class Reference(HTMLParser):
    def __init__(self):
        super().__init__()
        self.text = []
        self.tags = Counter()
        self.targets = []
        self.styles = Counter()
        self.active = []

    def handle_starttag(self, tag, attrs):
        if tag in ('br','li','p','pre','blockquote','tr','td','th','hr'):
            self.text.append(' ')
        self.tags[tag] += 1
        if tag in ('strong', 'em', 'del', 'code'):
            self.active.append(tag)
        if tag in ('img','a'):
            props = dict(attrs)
            self.targets.append(unquote(props.get('src' if tag=='img' else 'href') or ''))

    def handle_endtag(self, tag):
        if tag in self.active:
            self.active.remove(tag)

    def handle_data(self, data):
        self.text.append(data)
        for tag in set(self.active):
            self.styles[tag] += len(''.join(data.split()))

# Normalize only whitespace, since PDFs introduce line breaks during pagination.
def compare(example, blocks):
    expected = Reference()
    expected.feed(example['html'])
    expected.close()
    tags = Counter()
    styles = Counter()
    text, targets = [], []
    for block in blocks:
        text.append(' ')
        kind = block['kind']
        tags['li'] += bool(block.get('marker'))
        if kind == 'heading':
            tags['h'+str(block['level'])] += 1
        elif kind == 'rule':
            tags['hr'] += 1
        elif kind == 'table':
            tags['table'] += 1
            tags['tr'] += len(block['rows'])
        elif kind == 'code':
            tags['pre'] += 1
        runs = block.get('runs', [])
        if kind == 'table':
            runs = [r for row in block['rows'] for cell in row for r in [*cell,{'text':' '}]]
        if kind == 'image':
            runs = [block]
        previous = None
        for run in runs:
            href = run.get('href')
            if href is not None and href != previous:
                targets.append(unquote(href))
            previous = href
            if 'image' in run:
                targets.append(unquote(run['image']))
                continue
            value = run.get('text','')
            text.append(value)
            tags['br'] += value.count('\n') if kind != 'code' else 0
            for key,tag in [('bold','strong'),('italic','em'),('strike','del'),('inline','code')]:
                if run.get(key) or (tag=='code' and kind=='code'):
                    styles[tag] += len(''.join(value.split()))
    issues = []
    normalize = lambda parts: ' '.join(''.join(parts).split())
    if normalize(text) != normalize(expected.text):
        issues.append('text')
    if targets != expected.targets:
        issues.append('targets')
    if +styles != +expected.styles:
        issues.append('styles')
    if any(tags[tag]!=expected.tags[tag] for tag in 'li hr pre table tr br h1 h2 h3 h4 h5 h6'.split()):
        issues.append('structure')
    return issues

# Read either CommonMark JSON or the raw cmark-gfm spec, preserving blank lines.
def load_examples(path):
    source = Path(path).read_text()
    if source.startswith('['):
        return json.loads(source)
    fence = chr(96)*32
    examples = []
    section = 'Introduction'
    mode = None
    for line in source.splitlines():
        if mode and line == fence:
            examples.append(item)
            mode = None
        elif mode and line == '.':
            mode = 'html'
        elif mode:
            item[mode] += line.replace(chr(8594),chr(9))+'\n'
        elif line.startswith(fence+' example'):
            mode = 'markdown'
            item = dict(section=section, markdown='', html='', example=len(examples)+1)
        elif re.match(r'^##? ', line):
            section = line.lstrip('# ')
    if mode or not examples:
        raise ValueError('Incomplete example file')
    return examples

# Run each example in its own document so references cannot leak across cases.
def audit(path):
    examples = load_examples(path)
    js = """import {parse} from './src/parse.js'
    import fs from 'node:fs'
    for(const input of JSON.parse(fs.readFileSync(0,'utf8')))console.log(JSON.stringify(parse(input)))"""
    result = subprocess.run(['node','--input-type=module','-e',js],check=True,
                            input=json.dumps([e['markdown'] for e in examples]),text=True,capture_output=True)
    failures = {}
    for example,line in zip(examples,result.stdout.split('\n')[:-1],strict=True):
        issues = compare(example,json.loads(line))
        if issues:
            failures.setdefault(example['section'],[]).append(str(example['example'])+':'+','.join(issues))
    total = sum(map(len,failures.values()))
    print(path, len(examples)-total, 'matched out of',len(examples))
    for section, diffs in failures.items():
        print(section, ' '.join(diffs))

if __name__ == '__main__':
    if len(sys.argv)<2:
        sys.exit('Pass the paths to spec.json or spec.txt')
    for filename in sys.argv[1:]:
        if filename == '--pdf':
            continue
        audit(filename)
        if '--pdf' in sys.argv:
            subprocess.run(['node','tests/render-spec.mjs'],check=True,text=True,
                           input=json.dumps(load_examples(filename)))
