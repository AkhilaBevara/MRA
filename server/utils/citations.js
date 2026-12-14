function formatAuthorsAPA(authors = []) {
  if (!authors.length) return 'Unknown Author';
  if (authors.length === 1) return authors[0];
  if (authors.length <= 7) {
    return `${authors.slice(0, -1).join(', ')}, & ${authors[authors.length - 1]}`;
  }
  return `${authors.slice(0, 6).join(', ')}, ... ${authors[authors.length - 1]}`;
}

function toAPA(p) {
  const auth = formatAuthorsAPA(p.authors);
  const year = p.year ? `(${p.year})` : '(n.d.)';
  const doi = p.doi ? ` https://doi.org/${p.doi}` : p.url ? ` ${p.url}` : '';
  return `${auth} ${year}. ${p.title} ${p.journal}.${doi}`.trim();
}

function toMLA(p) {
  const first = p.authors?.[0] || 'Unknown Author';
  const auth = p.authors?.length > 1 ? `${first}, et al.` : first;
  return `${auth} "${p.title}" ${p.journal}, ${p.year || 'n.d.'}. ${p.url || ''}`.trim();
}

function toVancouver(p) {
  const auths = (p.authors || []).slice(0, 6).join(', ');
  const etAl = p.authors?.length > 6 ? ', et al.' : '';
  return `${auths}${etAl}. ${p.title} ${p.journal}. ${p.year || ''}. PMID: ${p.pmid || 'N/A'}.`.trim();
}

function toBibTeX(p) {
  const key = `pmid${p.pmid || Date.now()}`;
  const authors = (p.authors || ['Unknown']).join(' and ');
  return `@article{${key},
  title = {${p.title}},
  author = {${authors}},
  journal = {${p.journal || 'Unknown'}},
  year = {${p.year || ''}},
  pmid = {${p.pmid || ''}},
  doi = {${p.doi || ''}},
  url = {${p.url || ''}}
}`;
}

function formatCitations(papers, format = 'apa') {
  const fnMap = {
    apa: toAPA,
    mla: toMLA,
    vancouver: toVancouver,
    bibtex: toBibTeX,
  };
  const fn = fnMap[format.toLowerCase()] || toAPA;
  return papers.map(fn).join('\n\n');
}

module.exports = { formatCitations };
