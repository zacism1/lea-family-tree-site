// Family posters use the same public people and relationship fields as the interactive tree.
(function () {
  'use strict';
  const cardWidth = 210, cardHeight = 64, columnStep = 258, rowStep = 78;
  const gold = '#e7c783', cream = '#f6e9c9', sage = '#c3d0ae';
  const directions = {anc: 'Ancestors', desc: 'Descendants', both: 'Ancestors and descendants'};

  function layout(data, root, mode, limit, vertical, placeFamilies) {
    const nodes = [], edges = [], columns = new Map();
    const ids = new Set([root]);
    function branch(desc, sign) {
      let nextLeaf = 0;
      const side = [];
      function visit(id, depth, path) {
        const person = data[id];
        const node = {id, col: sign * depth, y: 0, cx: 0, children: []};
        side.push(node);
        columns.set(node.col, {depth, desc});
        ids.add(id);
        const relatives = desc ? person.c : [person.f, person.m];
        const children = node.children;
        if (depth + 1 < limit) {
          path.add(id);
          for (const relative of new Set(relatives)) {
            if (!data[relative] || path.has(relative)) continue;
            const child = visit(relative, depth + 1, path);
            const younger = desc ? data[relative] : person;
            const disputed = younger.fatherDisputed && younger.f === (desc ? id : relative);
            edges.push({from: node, to: child, sign, disputed});
            children.push(child);
          }
          path.delete(id);
        }
        node.y = children.length ? (children[0].y + children[children.length - 1].y) / 2 : nextLeaf++ * rowStep;
        return node;
      }
      const origin = visit(root, 0, new Set());
      if (vertical) {
        let parents = [origin];
        while (parents.length) {
          const families = parents.filter(node => node.children.length);
          placeFamilies(families, 0);
          parents = families.flatMap(node => node.children);
        }
      }
      const offset = origin.y;
      for (const node of side) {
        node.y -= offset;
        if (node.col || !nodes.length) nodes.push(node);
      }
    }
    if (mode !== 'desc') branch(false, mode === 'both' ? -1 : 1);
    if (mode !== 'anc') branch(true, 1);
    return {nodes, edges, columns, ids};
  }

  // Nine slices keep the original botanical corners in proportion on tall and wide posters.
  function frame(ctx, art, w, h) {
    ctx.fillStyle = '#102519';
    ctx.fillRect(0, 0, w, h);
    if (!art) {
      ctx.strokeStyle = gold;
      ctx.strokeRect(12, 12, w - 24, h - 24);
      return;
    }
    const sx = [0, 280, art.width - 280, art.width], sy = [0, 260, art.height - 260, art.height];
    const x = [0, 94, w - 94, w], y = [0, 87, h - 87, h];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        ctx.drawImage(art, sx[i], sy[j], sx[i+1]-sx[i], sy[j+1]-sy[j],
          x[i], y[j], x[i+1]-x[i], y[j+1]-y[j]);
      }
    }
  }

  function paint(data, root, mode, chart, art, nameParts, lifespan, genLabel, vertical, screenCardWidth) {
    const {nodes, edges, columns, ids} = chart;
    const first = Math.min(...columns.keys()), last = Math.max(...columns.keys());
    const top = Math.min(...nodes.map(n => n.y)), bottom = Math.max(...nodes.map(n => n.y));
    const unit = cardWidth/screenCardWidth;
    const left = Math.min(...nodes.map(n => n.cx))*unit, right = Math.max(...nodes.map(n => n.cx))*unit;
    const w = Math.max(680, vertical ? right-left+cardWidth+244 : (last-first)*columnStep+cardWidth+96);
    const h = Math.max(392, (vertical ? (last-first)*118 : bottom-top)+cardHeight+248);
    const scale = Math.min(3, 8192/w, 8192/h, Math.sqrt(12000000/(w*h)));
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(w*scale);
    canvas.height = Math.floor(h*scale);
    const ctx = canvas.getContext('2d', {alpha: false});
    ctx.scale(canvas.width/w, canvas.height/h);
    frame(ctx, art, w, h);
    function label(value, x, y, font, color, width) {
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(value, x, y, width);
    }
    function line(x1, y1, x2, y2, color) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      ctx.strokeStyle = color; ctx.stroke();
    }
    const cx = col => w/2 + (col - (first+last)/2) * columnStep;
    const xFor = node => vertical ? (w+146)/2+node.cx*unit-(left+right)/2 : cx(node.col);
    const rowY = col => (h+74)/2+(col-(first+last)/2)*118;
    const cy = node => vertical ? rowY(node.col) : (h + 74)/2 + node.y - (top+bottom)/2;
    const title = directions[mode] + ' of';
    label(title.toUpperCase(), w/2, 43, 'bold 13px Georgia, serif', gold, w-180);
    label(nameParts(data[root]).main, w/2, 81, 'bold 37px Georgia, serif', cream, w-168);
    ctx.lineWidth = 1;
    line(w/2-70, 112, w/2+70, 112, '#917642');
    for (const [col, column] of columns) {
      label(genLabel(column.depth, column.desc), vertical ? 113 : cx(col), vertical ? rowY(col) : 141,
        'italic 16px Georgia, serif', sage, vertical ? 154 : cardWidth);
    }
    for (const edge of edges) {
      // Draw both orientations in one local coordinate system.
      ctx.save();
      if (vertical) ctx.transform(0, 1, 1, 0, 0, 0);
      const half = (vertical ? cardHeight : cardWidth)/2;
      const along = vertical ? cy : xFor, across = vertical ? xFor : cy;
      const start = along(edge.from) + edge.sign*half;
      const end = along(edge.to) - edge.sign*half;
      const mid = (start+end)/2;
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#a5ad88';
      if (vertical) {
        ctx.beginPath();
        ctx.moveTo(start, across(edge.from));
        ctx.bezierCurveTo(mid, across(edge.from), mid, across(edge.to), end, across(edge.to));
        if (edge.disputed) { ctx.setLineDash([6, 4]); ctx.strokeStyle = gold; }
        ctx.stroke();
      } else {
        ctx.beginPath(); ctx.moveTo(start, across(edge.from)); ctx.lineTo(mid, across(edge.from));
        ctx.lineTo(mid, across(edge.to)); ctx.stroke();
        ctx.setLineDash(edge.disputed ? [5, 3] : []);
        line(mid, across(edge.to), end, across(edge.to), edge.disputed ? gold : '#a5ad88');
      }
      ctx.restore();
    }
    for (const node of nodes) {
      const x = xFor(node), y = cy(node), person = data[node.id];
      const selected = node.col === 0, parts = nameParts(person);
      ctx.fillStyle = selected ? '#33432b' : '#1c3226';
      ctx.strokeStyle = selected ? gold : '#849578';
      ctx.lineWidth = selected ? 1.8 : 1;
      ctx.beginPath(); ctx.roundRect(x-cardWidth/2, y-cardHeight/2, cardWidth, cardHeight, 7);
      ctx.fill(); ctx.stroke();
      if (selected) {
        ctx.strokeStyle = '#968256'; ctx.lineWidth = .75;
        ctx.strokeRect(x-cardWidth/2+5, y-cardHeight/2+5, cardWidth-10, cardHeight-10);
      }
      const max = cardWidth-22, font = 'bold 17px Georgia, serif';
      ctx.font = font;
      const lines = [''];
      for (const word of parts.main.split(/\s+/)) {
        const i = lines.length-1, candidate = (lines[i]+' '+word).trim();
        if (i === 0 && lines[i] && ctx.measureText(candidate).width > max) lines.push(word);
        else lines[i] = candidate;
      }
      const meta = [parts.born && 'née '+parts.born, lifespan(person), person.th && (person.th + (person.tu ? ' (?)' : ''))].filter(Boolean).join(' · ');
      const lineY = y - (lines.length-1)*9 - (meta ? 8 : 0);
      lines.forEach((s, i) => label(s, x, lineY+i*18, font, cream, max));
      if (meta) label(meta, x, lineY+(lines.length-1)*18+18, '13px system-ui, sans-serif', sage, max);
    }
    const hasDispute = edges.some(e => e.disputed);
    if (hasDispute) {
      ctx.setLineDash([5, 3]); line(w/2-100, h-66, w/2-69, h-66, gold); ctx.setLineDash([]);
      label('Disputed parentage', w/2+24, h-66, '15px Georgia, serif', gold, 177);
    }
    const count = ids.size;
    const note = count === 1 ? 'No linked '+(mode === 'both' ? 'parents or children' : mode === 'anc' ? 'parents' : 'children')+' recorded' :
      count+' people in the website tree';
    label('The Zac Family Tree  ·  '+note, w/2, h-37, '14px Georgia, serif', sage, w-180);
    return canvas;
  }

  window.bindTreePoster = function (data, nameParts, lifespan, genLabel, placeFamilies, screenCardWidth) {
    const get = id => document.getElementById(id);
    const dialog = get('poster-dialog'), preview = get('poster-preview'), save = get('poster-save');
    const mode = get('poster-mode'), depth = get('poster-depth'), status = get('poster-status');
    let artPromise, currentURL, revision = 0, root, gens;
    function clear() {
      revision++;
      preview.hidden = save.hidden = true;
      preview.removeAttribute('src'); save.removeAttribute('href');
      if (currentURL) URL.revokeObjectURL(currentURL);
      currentURL = null;
    }
    async function refresh() {
      clear();
      const version = revision;
      status.textContent = 'Preparing image…';
      try {
        if (!artPromise) {
          const img = new Image();
          img.src = 'assets/poster-frame.webp';
          artPromise = img.decode().then(() => img).catch(() => null);
        }
        const art = await artPromise;
        if (version !== revision) return;
        const kind = mode.value;
        const vertical = get('poster-layout').value === 'vertical';
        const chart = layout(data, root, kind, depth.value === 'all' ? Infinity : gens, vertical, placeFamilies);
        const canvas = paint(data, root, kind, chart, art, nameParts, lifespan, genLabel, vertical, screenCardWidth);
        const dimensions = canvas.width+' × '+canvas.height+' px';
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        canvas.width = canvas.height = 1;
        if (version !== revision) return;
        if (!blob) throw new Error('Image encoding failed');
        currentURL = URL.createObjectURL(blob);
        preview.src = save.href = currentURL;
        save.download = nameParts(data[root]).main.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/-$/, '')+'-'+directions[kind].toLowerCase().replaceAll(' ','-')+'.png';
        preview.alt = directions[kind]+' of '+data[root].n;
        preview.hidden = save.hidden = false;
        status.textContent = chart.ids.size+(chart.ids.size === 1 ? ' person' : ' people')+' · '+dimensions;
      } catch (error) {
        if (revision === version) status.textContent = 'The image could not be created. Try a smaller generation setting.';
      }
    }
    get('poster-open').addEventListener('click', () => {
      root = get('who').value; gens = Number(get('gens').value);
      get('poster-person').textContent = data[root].n;
      const view = get('mode').value;
      mode.value = view === 'fam' ? 'both' : view;
      get('poster-layout').value = document.querySelector('[data-layout][aria-pressed="true"]').dataset.layout;
      depth.value = 'view';
      depth.options[0].textContent = 'Current setting ('+gens+' generations)';
      dialog.showModal(); refresh();
    });
    mode.addEventListener('change', refresh);
    depth.addEventListener('change', refresh);
    get('poster-layout').addEventListener('change', refresh);
    dialog.addEventListener('close', () => { if (!dialog.open) clear(); });
  };
})();
