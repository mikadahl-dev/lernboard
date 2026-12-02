import { execFile } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const aliases = [
  'Meta 100k GPU RoCE CCLX DQPLB',
  'Google TPU v4 OCS ICI',
  'Alibaba HPN High Performance Network',
  'xAI Colossus Spectrum-X NVIDIA',
  'OpenAI MRC SRv6 Multipath Reliable Connection',
  'ByteDance ByteRobust',
];
const stop = new Set('about also and auf aus bei can das dem den der des die ein eine explain for from have how ich ist kann man mit oder sind the this und von was welche wie wird with you zur zum'.split(' '));

function words(text) {
  return (text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}-]{2,}/gu) || [])
    .filter(word => !stop.has(word));
}

export async function loadPapers(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const names = entries.filter(entry => entry.isFile() && /\.pdf$/i.test(entry.name))
    .map(entry => entry.name).sort();
  if (names.length === 0) throw new Error('Keine PDF-Dateien im Basis-Paper-Ordner.');
  return Promise.all(names.map(async file => {
    const { stdout } = await run('pdftotext', ['-enc', 'UTF-8', join(directory, file), '-'], {
      maxBuffer: 16 * 1024 * 1024, timeout: 30_000,
    });
    const pages = stdout.split('\f').map((text, index) => {
      text = text.replace(/\s+/g, ' ').trim();
      return { number: index + 1, text, terms: new Set(words(text)) };
    }).filter(page => page.text);
    if (!pages.length) throw new Error('Kein extrahierbarer Text in ' + file);
    const titleTerms = new Set(words(file.replaceAll('-', ' ') + ' ' + (aliases[Number(file.slice(0, 2)) - 1] || '')));
    return { file, pages, titleTerms };
  }));
}

export function paperContext(papers, request) {
  const query = new Set(words([request.question, request.selection, ...(request.sources || []).map(source => source.title + ' ' + source.text.slice(0, 1800))].join(' ')));
  const branch = new Set(words((request.context || []).map(item => item.title + ' ' + item.question).join(' ')));
  const terms = new Set([...query, ...branch]);
  const total = papers.reduce((sum, paper) => sum + paper.pages.length, 0);
  const weights = new Map([...terms].map(term => {
    const count = papers.reduce((sum, paper) => sum + paper.pages.filter(page => page.terms.has(term)).length, 0);
    return [term, Math.log((total + 1) / (count + 1)) * (query.has(term) ? 1 : .3)];
  }));
  const ranked = papers.flatMap(paper => {
    const titleScore = [...query].filter(term => paper.titleTerms.has(term)).length;
    return paper.pages.map(page => ({
      file: paper.file, page: page.number, text: page.text,
      score: [...weights].reduce((sum, [term, weight]) => sum + (page.terms.has(term) ? weight : 0), titleScore),
    }));
  }).sort((a, b) => b.score - a.score);
  const excerpt = ({ file, page, text }) => ({ file, pdfPage: page, text });
  const bestPerPaper = papers.map(paper => ranked.find(page => page.file === paper.file));
  const sourcePages = (request.sources || []).slice(0, 12).map(source => {
    const sourceTerms = [...new Set(words(source.title + ' ' + source.text.slice(0, 1800)))];
    let best, bestScore = 0;
    for (const paper of papers) {
      const titleScore = sourceTerms.filter(term => paper.titleTerms.has(term)).length;
      for (const page of paper.pages) {
        const score = titleScore + sourceTerms.reduce((sum, term) =>
          sum + (page.terms.has(term) ? weights.get(term) || 0 : 0), 0);
        if (score <= bestScore) continue;
        bestScore = score;
        best = ranked.find(candidate => candidate.file === paper.file && candidate.page === page.number);
      }
    }
    return best;
  }).filter(Boolean);
  const bestSet = new Set([...bestPerPaper, ...sourcePages]);
  return {
    overview: papers.map(({ file, pages }) => excerpt({ file, page: pages[0].number, text: pages[0].text.slice(0, 1700) })),
    excerpts: [...bestSet, ...ranked.filter(page => !bestSet.has(page) && page.score > 0).slice(0, 8)].map(excerpt),
  };
}
