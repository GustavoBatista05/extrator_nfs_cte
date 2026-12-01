const folderInput = document.getElementById('folderInput');
const filesInput = document.getElementById('filesInput');
const blockSizeInput = document.getElementById('blockSizeInput');
const emptyState = document.getElementById('emptyState');
const resultsSection = document.getElementById('resultsSection');
const blocksContainer = document.getElementById('blocksContainer');
const downloadTxtBtn = document.getElementById('downloadTxtBtn');

let state = {
  filesProcessed: 0,
  totalRaw: 0,
  uniqueNumbers: [],
  copiedBlocks: new Set()
};

folderInput.addEventListener('change', (e) => processFiles(e.target.files));
filesInput.addEventListener('change', (e) => processFiles(e.target.files));
blockSizeInput.addEventListener('input', () => {
  if (state.uniqueNumbers.length > 0) {
    state.copiedBlocks.clear();
    renderResults();
  }
});

async function processFiles(fileList) {
  const xmlFiles = Array.from(fileList)
    .filter((file) => file.name.toLowerCase().endsWith('.xml'))
    .sort((a, b) => a.name.localeCompare(b.name));

  if (xmlFiles.length === 0) {
    alert('Nenhum arquivo .xml encontrado na seleção.');
    return;
  }

  const parser = new DOMParser();
  const allNumbers = [];
  let cteCount = 0;

  for (const file of xmlFiles) {
    try {
      const text = await file.text();
      const xmlDoc = parser.parseFromString(text, 'application/xml');

      if (xmlDoc.querySelector('parsererror')) continue;

      const infNFes = xmlDoc.getElementsByTagName('infNFe');
      if (infNFes.length === 0) continue;

      cteCount++;

      for (let i = 0; i < infNFes.length; i++) {
        const chaveEl = infNFes[i].getElementsByTagName('chave')[0];
        if (chaveEl && chaveEl.textContent) {
          const chave = chaveEl.textContent.trim();
          if (chave.length === 44) {
            const numeroNF = chave.substring(25, 34).replace(/^0+/, '') || '0';
            allNumbers.push(numeroNF);
          }
        }
      }
    } catch (err) {
      console.warn(`Erro ao ler ${file.name}:`, err);
    }
  }

  state.filesProcessed = cteCount;
  state.totalRaw = allNumbers.length;
  state.uniqueNumbers = [...new Set(allNumbers)];
  state.copiedBlocks.clear();

  renderResults();
}

function chunkArray(array, size) {
  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

function updateCopiedCounter(totalBlocks) {
  document.getElementById('statBlocks').textContent = `${state.copiedBlocks.size} / ${totalBlocks}`;
}

function renderResults() {
  const blockSize = Math.max(1, parseInt(blockSizeInput.value, 10) || 50);
  const blocks = chunkArray(state.uniqueNumbers, blockSize);

  document.getElementById('statFiles').textContent = state.filesProcessed;
  document.getElementById('statTotalRaw').textContent = state.totalRaw;
  document.getElementById('statUnique').textContent = state.uniqueNumbers.length;
  updateCopiedCounter(blocks.length);

  blocksContainer.innerHTML = '';

  blocks.forEach((block, index) => {
    const blockNumber = index + 1;
    const textContent = block.join(', ');
    const isAlreadyCopied = state.copiedBlocks.has(blockNumber);

    const card = document.createElement('div');
    card.className = `block-card ${isAlreadyCopied ? 'is-copied' : ''}`;
    card.innerHTML = `
      <div class="block-header">
        <div class="block-title-group">
          <span class="block-title">Bloco ${blockNumber}</span>
          <span class="block-badge">${block.length} notas</span>
          <span class="copied-status ${isAlreadyCopied ? '' : 'hidden'}">✓ Já copiado</span>
        </div>
        <button class="btn ${isAlreadyCopied ? 'btn-copied' : 'btn-primary'} btn-sm copy-btn">
          ${isAlreadyCopied ? '🔄 Copiar Novamente' : '📋 Copiar Bloco'}
        </button>
      </div>
      <div class="block-body">
        <textarea class="block-textarea" readonly>${textContent}</textarea>
      </div>
    `;

    const copyBtn = card.querySelector('.copy-btn');
    const statusBadge = card.querySelector('.copied-status');

    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(textContent).then(() => {
        state.copiedBlocks.add(blockNumber);
        card.classList.add('is-copied');
        statusBadge.classList.remove('hidden');

        copyBtn.textContent = '✅ Copiado!';
        copyBtn.classList.remove('btn-primary');
        copyBtn.classList.add('btn-copied');

        updateCopiedCounter(blocks.length);

        setTimeout(() => {
          copyBtn.textContent = '🔄 Copiar Novamente';
        }, 1500);
      });
    });

    blocksContainer.appendChild(card);
  });

  emptyState.classList.add('hidden');
  resultsSection.classList.remove('hidden');
}

downloadTxtBtn.addEventListener('click', () => {
  const blockSize = Math.max(1, parseInt(blockSizeInput.value, 10) || 50);
  const blocks = chunkArray(state.uniqueNumbers, blockSize);

  const header = [
    `Arquivos CT-e processados: ${state.filesProcessed}`,
    `Total de notas no geral (com repetições): ${state.totalRaw}`,
    `Total de NFs únicas (sem repetição): ${state.uniqueNumbers.length}`,
    `Total de blocos (até ${blockSize} notas por bloco): ${blocks.length}`,
    '============================================================'
  ].join('\n');

  const body = blocks
    .map((b, idx) => `\n--- BLOCO ${idx + 1} (${b.length} notas) ---\n${b.join(', ')}`)
    .join('\n');

  const blob = new Blob([header + '\n' + body], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'notas_extraidas.txt';
  a.click();
  URL.revokeObjectURL(url);
});
