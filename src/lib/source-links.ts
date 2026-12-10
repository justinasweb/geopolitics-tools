// Sources whose terms ask for links in the credit: the words that link, and where, within that source's part of a
// source line (parts are separated by "; "). WRI Aqueduct: "accessed on [date], aqueduct.wri.org (CC BY 4.0)", its
// site and its licence linked. CelesTrak: "Orbital data from CelesTrak" with a link, as its permission of 10 Nov 2026
// asks. PeeringDB: its name linked to peeringdb.com, followed by the fetch date (src/lib/data.ts). IPC: "updated
// [date], ipcinfo.org, cadreharmonise.org (CC BY-NC-SA 3.0 IGO)", its sites and its licence linked, as its terms ask
// (cadreharmonise.org answers at www., over https, since 25 Nov 2026; the bare name refused connections). The IMF:
// the dataset's name linked to its IMF page, as its permission of 28 Nov 2026 asks (World Economic Outlook: the IMF's
// list of WEO databases, so the link holds for every release). Pure and small, so the map panels use it in the browser too.
export const SOURCE_LINKS: Record<string, [words: string, href: string][]> = {
  'WRI Aqueduct': [['aqueduct.wri.org', 'https://aqueduct.wri.org/'], ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/']],
  CelesTrak: [['CelesTrak', 'https://celestrak.org']],
  PeeringDB: [['PeeringDB', 'https://www.peeringdb.com/']],
  'IMF World Economic Outlook': [['IMF World Economic Outlook', 'https://www.imf.org/en/Publications/SPROLLs/world-economic-outlook-databases']],
  'USGS Mineral Commodity Summaries': [['USGS Mineral Commodity Summaries', 'https://www.usgs.gov/centers/national-minerals-information-center/mineral-commodity-summaries']],
  'SIPRI Arms Transfers Database': [['SIPRI Arms Transfers Database', 'https://www.sipri.org/databases/armstransfers']],
  'Data on GPU clusters': [['Data on GPU clusters', 'https://epoch.ai/data/gpu-clusters'], ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/']],
  'Data on AI models': [['Data on AI models', 'https://epoch.ai/data/notable-ai-models'], ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/']],
  'IMF PortWatch': [['IMF PortWatch', 'https://portwatch.imf.org/']],
  'Ember, Yearly Electricity Data': [['Ember, Yearly Electricity Data', 'https://ember-energy.org/data/yearly-electricity-data/']],
  'ipcinfo.org': [['ipcinfo.org', 'https://www.ipcinfo.org/'], ['cadreharmonise.org', 'https://www.cadreharmonise.org/'], ['CC BY-NC-SA 3.0 IGO', 'https://creativecommons.org/licenses/by-nc-sa/3.0/igo/']],
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** A source line's credits as pieces of text, each with the link it carries, if any. */
export function sourcePieces(text: string): { text: string; href?: string }[] {
  const out: { text: string; href?: string }[] = [];
  text.split('; ').forEach((part, i) => {
    if (i) out.push({ text: '; ' });
    let rest = part;
    for (const [words, href] of Object.entries(SOURCE_LINKS).find(([n]) => part.includes(n))?.[1] ?? []) {
      const at = rest.indexOf(words);
      if (at < 0) continue;
      if (at) out.push({ text: rest.slice(0, at) });
      out.push({ text: words, href });
      rest = rest.slice(at + words.length);
    }
    if (rest) out.push({ text: rest });
  });
  return out;
}

/** The credits as escaped HTML, with their links. */
export const sourceLinksHtml = (text: string): string =>
  sourcePieces(text).map((p) => (p.href ? `<a href="${p.href}" rel="noopener">${esc(p.text)}</a>` : esc(p.text))).join('');
