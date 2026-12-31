// Onde ficam as fotos geradas por tools/publicar_fotos.py.
// Fotos no Cloudflare R2 (bucket natal-solidario).
// Para testar só com as fotos do computador, troque por 'midia/'.
const MIDIA_BASE_URL = 'https://pub-53bad8ccdd88409c991900940e89b5e6.r2.dev/';
const FOTOS_POR_VEZ = 60;

// Monta a galeria do ano a partir de fotos/<ano>.js (window.GALERIAS[ano]).
function montarGaleria() {
    const gallery = document.getElementById('gallery');
    if (!gallery || !gallery.dataset.ano) return;
    const ano = gallery.dataset.ano;
    const todos = (window.GALERIAS && window.GALERIAS[ano]) || [];
    if (!todos.length) return;

    const base = `${MIDIA_BASE_URL}${ano}/`;
    // Vídeos ficam numa seção própria, antes das fotos (ver montarVideos)
    const videos = todos.filter((i) => i.tipo === 'video');
    const itens = todos.filter((i) => i.tipo !== 'video');
    if (videos.length) montarVideos(gallery, videos, base, itens.length);
    if (!itens.length) return;
    let mostrados = 0;
    let numeroFoto = 0;

    const botaoMais = document.createElement('button');
    botaoMais.type = 'button';
    botaoMais.className = 'btn-mais-fotos';
    gallery.after(botaoMais);

    function mostrarMais() {
        const fim = Math.min(mostrados + FOTOS_POR_VEZ, itens.length);
        const frag = document.createDocumentFragment();
        for (let i = mostrados; i < fim; i++) {
            const item = itens[i];
            if (item.tipo === 'video') {
                const video = document.createElement('video');
                video.className = 'gallery-video';
                video.src = `${base}videos/${item.nome}.mp4`;
                video.poster = `${base}videos/${item.nome}.jpg`;
                video.controls = true;
                video.preload = 'none';
                video.playsInline = true;
                frag.appendChild(video);
            } else {
                numeroFoto++;
                const img = document.createElement('img');
                img.className = 'gallery-img';
                img.src = `${base}thumb/${item.nome}.jpg`;
                img.dataset.full = `${base}web/${item.nome}.jpg`;
                img.alt = `Natal ${ano} — foto ${numeroFoto}`;
                img.width = item.w;
                img.height = item.h;
                img.loading = 'lazy';
                img.decoding = 'async';
                frag.appendChild(img);
            }
        }
        gallery.appendChild(frag);
        mostrados = fim;
        const restam = itens.length - mostrados;
        botaoMais.hidden = restam === 0;
        botaoMais.textContent = `Ver mais fotos (${restam} restantes)`;
    }

    botaoMais.addEventListener('click', mostrarMais);
    mostrarMais();

    // Usados pelo lightbox e pelos botões de atalho
    gallery.totalFotos = itens.length;
    gallery.temMais = () => mostrados < itens.length;
    gallery.carregarMais = () => { if (!gallery.temMais()) return false; mostrarMais(); return true; };
    gallery.carregarTudo = () => { while (gallery.temMais()) mostrarMais(); };

    criarAtalhosGaleria(gallery);
}

// Seção "Vídeos" antes da galeria de fotos + botões "📷 Fotos (N)" e "🎬 Vídeos (N)" para pular entre elas.
function montarVideos(gallery, videos, base, totalFotos) {
    const tituloFotos = gallery.previousElementSibling; // o <h2> "Galeria de Fotos"
    const ancora = tituloFotos && tituloFotos.tagName === 'H2' ? tituloFotos : gallery;
    ancora.id = ancora.id || 'galeria-fotos';

    // Abas que filtram o que aparece: Tudo / Fotos / Vídeos
    const area = gallery.parentElement;
    area.dataset.filtro = 'tudo';
    const atalhos = document.createElement('div');
    atalhos.className = 'galeria-abas';
    atalhos.setAttribute('role', 'tablist');
    const abas = [['tudo', 'Tudo', totalFotos + videos.length], ['fotos', '📷 Fotos', totalFotos], ['videos', '🎬 Vídeos', videos.length]]
        .filter(([, , n]) => n > 0);
    atalhos.innerHTML = abas.map(([filtro, nome, n]) =>
        `<button type="button" role="tab" class="galeria-aba" data-filtro="${filtro}" aria-selected="${filtro === 'tudo'}">${nome} <span>${n}</span></button>`).join('');
    atalhos.addEventListener('click', (e) => {
        const aba = e.target.closest('.galeria-aba');
        if (!aba) return;
        area.dataset.filtro = aba.dataset.filtro;
        atalhos.querySelectorAll('.galeria-aba').forEach((b) => b.setAttribute('aria-selected', String(b === aba)));
        // Se a barra já estava presa no topo, volta para o começo do que foi escolhido
        if (atalhos.getBoundingClientRect().top <= alturaCabecalho() + 2) {
            window.scrollTo({ top: atalhos.getBoundingClientRect().top + window.scrollY - alturaCabecalho(), behavior: 'smooth' });
        }
        window.dispatchEvent(new Event('scroll')); // atualiza os botões flutuantes
    });

    // A barra de abas gruda logo abaixo do cabeçalho (que muda de altura no celular)
    const alturaCabecalho = () => (document.querySelector('header') || { offsetHeight: 0 }).offsetHeight;
    const ajustarTopo = () => atalhos.style.setProperty('--topo-abas', `${alturaCabecalho()}px`);
    ajustarTopo();
    window.addEventListener('resize', ajustarTopo);

    const secao = document.createElement('div');
    secao.className = 'galeria-videos';
    secao.innerHTML = `<h2 class="section-title" id="galeria-videos" style="font-size: 2rem; margin-top: 10px;">Vídeos</h2>`;
    const grade = document.createElement('div');
    grade.className = 'video-grid';
    videos.forEach((item, n) => {
        const video = document.createElement('video');
        video.className = 'gallery-video';
        video.src = `${base}videos/${item.nome}.mp4`;
        video.poster = `${base}videos/${item.nome}.jpg`;
        video.controls = true;
        video.preload = 'none';
        video.playsInline = true;
        video.setAttribute('aria-label', `Vídeo ${n + 1}`);
        // Tocar um vídeo pausa os outros
        video.addEventListener('play', () => grade.querySelectorAll('video').forEach((v) => { if (v !== video) v.pause(); }));
        grade.appendChild(video);
    });
    secao.appendChild(grade);

    ancora.before(atalhos, secao);
    ancora.style.marginTop = '40px';

    const vazio = gallery.querySelector('.empty-gallery');
    if (vazio && !totalFotos) vazio.querySelector('p:last-child').textContent = 'Por enquanto, só vídeos neste ano.';
}

// Botões flutuantes "⬆ Início" e "Ir para o final ⬇" enquanto a pessoa rola pelas fotos.
function criarAtalhosGaleria(gallery) {
    if (gallery.totalFotos < 24) return; // poucas fotos: não precisa

    const caixa = document.createElement('div');
    caixa.className = 'galeria-atalhos';
    caixa.innerHTML = `
        <button type="button" class="atalho-topo" aria-label="Voltar ao início das fotos">⬆ Início</button>
        <button type="button" class="atalho-fim" aria-label="Ir para a última foto">Ir para o final ⬇</button>`;
    document.body.appendChild(caixa);
    const topo = caixa.querySelector('.atalho-topo');
    const fim = caixa.querySelector('.atalho-fim');

    topo.addEventListener('click', () => gallery.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    fim.addEventListener('click', () => {
        gallery.carregarTudo();
        // Rola até a última foto (as do meio não são baixadas no caminho: elas têm loading="lazy")
        gallery.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'end' });
    });

    function atualizar() {
        const r = gallery.getBoundingClientRect();
        const alturaTela = window.innerHeight;
        const dentro = r.top < alturaTela * 0.4 && r.bottom > alturaTela * 0.3;
        caixa.classList.toggle('visivel', dentro);
        topo.hidden = r.top > -alturaTela * 0.5;
        fim.hidden = !gallery.temMais() && r.bottom < alturaTela + 150;
    }
    window.addEventListener('scroll', atualizar, { passive: true });
    window.addEventListener('resize', atualizar);
    new MutationObserver(atualizar).observe(gallery, { childList: true });
    atualizar();
}

// Capa dos cards de ano na página inicial: <div class="year-card-bg" data-capa="2017/thumb/foto.jpg">
// Se a foto não carregar, fica o degradê verde que já está no style do card.
function aplicarCapas() {
    document.querySelectorAll('.year-card-bg[data-capa]').forEach((card) => {
        const url = MIDIA_BASE_URL + card.dataset.capa;
        const img = new Image();
        img.onload = () => { card.style.backgroundImage = `url('${url}')`; };
        img.src = url;
    });
}

// Mapa do trajeto: <div id="mapa-carreata"> + mapa/trajeto.js (window.MAPA_TRAJETO),
// gerado por tools/gerar_mapa.py com dados reais do OpenStreetMap.
// Tipos de ponto: "saida" (casinha com bandeira), "parada" (alfinete numerado),
// "doces" (caminho onde entregamos bastante) e "passagem" (só caminho).
function montarMapa() {
    const caixa = document.getElementById('mapa-carreata');
    const mapa = window.MAPA_TRAJETO;
    if (!caixa || !mapa || !Array.isArray(mapa.pontos) || mapa.pontos.length < 2) return;
    const pontos = mapa.pontos;
    const L = mapa.largura, A = mapa.altura;

    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const rota = mapa.rota;

    // Posição do nome em relação ao centro do marcador
    const lados = {
        direita:  { dx: 26,  dy: 6,  anchor: 'start' },
        esquerda: { dx: -26, dy: 6,  anchor: 'end' },
        cima:     { dx: 0,   dy: -28, anchor: 'middle' },
        baixo:    { dx: 0,   dy: 38, anchor: 'middle' },
    };
    const rotulo = (p, nome, cy, classe = '') => {
        const l = lados[p.rotulo] || lados.direita;
        return `<text x="${l.dx}" y="${cy + l.dy}" text-anchor="${l.anchor}" class="mapa-rotulo ${classe}">${nome}</text>`;
    };

    let numero = 0;
    const marcadores = [];
    const lista = [];
    pontos.forEach((p) => {
        const nome = esc(p.nome);
        const pos = `transform="translate(${p.x},${p.y})"`;
        if (p.tipo === 'parada') {
            numero++;
            // Alfinete: a ponta fica exatamente no ponto; o círculo fica 34px acima
            marcadores.push(`
                <g class="mapa-parada" ${pos}>
                    <title>${numero}. ${nome}</title>
                    <ellipse cx="0" cy="2" rx="9" ry="3.5" class="mapa-sombra"/>
                    <path d="M0 0 C-5 -11 -18 -19 -18 -34 A18 18 0 1 1 18 -34 C18 -19 5 -11 0 0 Z" class="mapa-alfinete"/>
                    <text x="0" y="-34" class="mapa-numero">${numero}</text>
                    ${rotulo(p, nome, -34)}
                </g>`);
            lista.push(`<li class="parada"><span class="mapa-num">${numero}</span>${nome}</li>`);
        } else if (p.tipo === 'saida') {
            // Casinha com bandeira
            marcadores.push(`
                <g class="mapa-saida" ${pos}>
                    <title>Saída: ${nome}</title>
                    <ellipse cx="0" cy="2" rx="24" ry="5" class="mapa-sombra"/>
                    <rect x="-18" y="-26" width="36" height="27" rx="2" class="mapa-casa-parede"/>
                    <path d="M-24 -24 L0 -44 L24 -24 Z" class="mapa-casa-telhado"/>
                    <rect x="-5" y="-14" width="10" height="15" rx="1.5" class="mapa-casa-porta"/>
                    <rect x="-14" y="-20" width="7" height="7" class="mapa-casa-janela"/>
                    <rect x="7" y="-20" width="7" height="7" class="mapa-casa-janela"/>
                    <line x1="0" y1="-44" x2="0" y2="-72" class="mapa-mastro"/>
                    <path d="M0 -72 Q9 -76 18 -71 T34 -70 L34 -56 Q26 -60 18 -57 T0 -58 Z" class="mapa-bandeira"/>
                    ${rotulo(p, 'Saída: ' + nome, -8)}
                </g>`);
            lista.push(`<li class="saida"><span class="mapa-num">🏠</span>${nome}</li>`);
        } else if (p.tipo === 'doces') {
            // Caminho com muita entrega: montinho de doces
            marcadores.push(`
                <g class="mapa-doces" ${pos}>
                    <title>Muitos doces entregues: ${nome}</title>
                    <circle r="26" class="mapa-doces-brilho"/>
                    <text x="-13" y="-6" class="mapa-emoji">🍬</text>
                    <text x="12" y="-9" class="mapa-emoji">🍭</text>
                    <text x="0" y="10" class="mapa-emoji">🍫</text>
                    ${rotulo(p, nome, 0, 'mapa-rotulo-doces')}
                </g>`);
            lista.push(`<li class="doces"><span class="mapa-num">🍬</span>${nome}</li>`);
        } else {
            marcadores.push(`
                <g class="mapa-passagem" ${pos}>
                    <title>Passando por ${nome}</title>
                    <circle r="7" class="mapa-passagem-ponto"/>
                    ${rotulo(p, nome, -16, 'mapa-rotulo-passagem')}
                </g>`);
            lista.push(`<li class="passagem">${nome}</li>`);
        }
    });

    // Camionete preta (virada para a direita) com o Papai Noel e o saco de presentes na caçamba.
    // A origem (0,0) fica no chão, no meio da camionete.
    const camionete = `
        <g class="mapa-camionete"><g class="mapa-camionete-corpo">
            <ellipse cx="0" cy="1" rx="38" ry="4" class="mapa-sombra"/>
            <ellipse cx="-27" cy="-30" rx="9" ry="10" fill="#8b5a2b"/>
            <path d="M-31 -39 Q-27 -44 -23 -39" fill="none" stroke="#5c3a17" stroke-width="2"/>
            <circle cx="-24" cy="-33" r="2.2" fill="#F8B229"/>
            <path d="M-21 -26 Q-21 -44 -12 -44 Q-3 -44 -3 -26 Z" fill="#D42426"/>
            <rect x="-21" y="-33" width="18" height="3.5" fill="#222"/>
            <rect x="-14" y="-33.5" width="4" height="4.5" fill="#F8B229"/>
            <path d="M-6 -40 L3 -52" stroke="#D42426" stroke-width="5" stroke-linecap="round"/>
            <circle cx="4" cy="-53.5" r="3.2" fill="#fff"/>
            <circle cx="-12" cy="-50" r="6" fill="#f5c9a6"/>
            <path d="M-18 -49 Q-12 -36 -6 -49 Q-12 -45 -18 -49 Z" fill="#fff"/>
            <path d="M-19 -53 Q-12 -66 -1 -62 L-5 -54 Z" fill="#D42426"/>
            <rect x="-20" y="-55" width="15" height="3.5" rx="1.7" fill="#fff"/>
            <circle cx="-1" cy="-62" r="2.6" fill="#fff"/>
            <path d="M-36 -26 L2 -26 L2 -14 L-36 -14 Z" fill="#1b1b1b"/>
            <path d="M2 -14 L2 -36 Q2 -38 4 -38 L17 -38 L26 -27 L35 -25 Q38 -24 38 -21 L38 -14 Z" fill="#111"/>
            <path d="M6 -34.5 L16 -34.5 L22.5 -27 L6 -27 Z" fill="#9fd4ff" opacity="0.85"/>
            <rect x="-38" y="-17" width="77" height="8" rx="3" fill="#0b0b0b"/>
            <rect x="35" y="-23" width="4" height="3" rx="1" fill="#ffe082"/>
            <rect x="-38" y="-25" width="3" height="5" fill="#D42426"/>
            <circle cx="-23" cy="-8" r="8" fill="#222" stroke="#444" stroke-width="2.5"/>
            <circle cx="-23" cy="-8" r="3" fill="#bbb"/>
            <circle cx="24" cy="-8" r="8" fill="#222" stroke="#444" stroke-width="2.5"/>
            <circle cx="24" cy="-8" r="3" fill="#bbb"/>
        </g></g>`;

    const bairros = mapa.bairros || [];
    const camada = (lista, classe) => `<g class="${classe}">${(lista || []).map((d) => `<path d="${d}"/>`).join('')}</g>`;
    caixa.innerHTML = `
        <svg viewBox="0 0 ${L} ${A}" role="img" aria-label="Mapa do trajeto da carreata em Curitiba">
            <defs><clipPath id="mapa-recorte"><rect width="${L}" height="${A}" rx="18"/></clipPath></defs>
            <g clip-path="url(#mapa-recorte)">
            <rect width="${L}" height="${A}" class="mapa-fundo"/>
            <g class="mapa-bairros">${bairros.map((b, i) =>
                `<path d="${b.d}" class="mapa-bairro mapa-bairro-${b.nome === 'CIC' ? 'cic' : i % 4}"/>`).join('')}</g>
            ${camada(mapa.rios, 'mapa-rios')}
            ${camada(mapa.ruas && mapa.ruas.pequena, 'mapa-ruas-pequenas')}
            ${camada(mapa.ruas && mapa.ruas.media, 'mapa-ruas-medias')}
            ${camada(mapa.ruas && mapa.ruas.grande, 'mapa-ruas-grandes')}
            <g class="mapa-bairro-nomes">${bairros.filter((b) => b.rotulo).map((b) =>
                `<text x="${b.x}" y="${b.y}" class="${b.nome === 'CIC' ? 'mapa-bairro-cic-nome' : ''}">${esc(b.nome)}</text>`).join('')}</g>
            <g class="mapa-bussola" transform="translate(${L - 42},48)">
                <circle r="20"/><path d="M0 -14 L6 4 L0 0 L-6 4 Z"/><text y="-24">N</text>
            </g>
            <text x="24" y="${A - 22}" class="mapa-cidade">Curitiba · PR</text>
            <path d="${rota}" class="mapa-rota-sombra"/>
            <path d="${rota}" class="mapa-rota"/>
            <g class="mapa-setas"></g>
            ${marcadores.join('')}
            <g class="mapa-balas"></g>
            ${camionete}
            </g>
        </svg>
        <ol class="mapa-lista">${lista.join('')}</ol>
        <p class="mapa-nota">Trajeto aproximado${mapa.km ? ` (cerca de ${Math.round(mapa.km)} km)` : ''} · Mapa: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">colaboradores do OpenStreetMap</a></p>`;

    desenharSetas(caixa, pontos);
    posicionarNomes(caixa, pontos);
    // As fontes podem terminar de carregar depois: mede de novo com a largura certa
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => posicionarNomes(caixa, pontos));
    animarCamionete(caixa, pontos);
}

// Coloca cada nome no lado em que ele menos atrapalha: testa várias posições em volta do marcador
// e escolhe a que encosta menos no caminho, nos outros marcadores e nos outros nomes.
function posicionarNomes(caixa, pontos) {
    const svg = caixa.querySelector('svg');
    const rota = svg.querySelector('.mapa-rota');
    const [, , L, A] = svg.getAttribute('viewBox').split(' ').map(Number);
    const grupos = svg.querySelectorAll('.mapa-parada, .mapa-saida, .mapa-doces, .mapa-passagem');

    // Área ocupada por cada tipo de marcador (em volta do ponto x,y)
    const areaMarcador = {
        parada: [-19, -55, 19, 3], saida: [-25, -73, 35, 5], doces: [-27, -27, 27, 27], passagem: [-8, -8, 8, 8],
    };
    const caixas = pontos.map((p) => {
        const [x1, y1, x2, y2] = areaMarcador[p.tipo] || areaMarcador.passagem;
        return [p.x + x1, p.y + y1, p.x + x2, p.y + y2];
    });

    // Pontinhos ao longo do caminho, para saber onde ele passa
    const total = rota.getTotalLength();
    const caminho = [];
    for (let d = 0; d <= total; d += 5) caminho.push(rota.getPointAtLength(d));

    const sobrepoe = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) *
                               Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    const colocados = [];

    grupos.forEach((g, i) => {
        const texto = g.querySelector('.mapa-rotulo');
        const p = pontos[i];
        if (!texto || !p) return;
        const larg = texto.getComputedTextLength();
        const alt = texto.classList.contains('mapa-rotulo-passagem') ? 15 : 18;
        const [bx1, by1, bx2, by2] = caixas[i].map((v, k) => v - (k % 2 ? p.y : p.x)); // relativo ao ponto
        const meioY = (by1 + by2) / 2;
        const G = 6; // folga entre o marcador e o nome
        // [nome do lado, x, y da linha de base, alinhamento]
        const opcoes = [
            ['direita', bx2 + G, meioY + alt * 0.35, 'start'],
            ['esquerda', bx1 - G, meioY + alt * 0.35, 'end'],
            ['cima', 0, by1 - G, 'middle'],
            ['baixo', 0, by2 + G + alt * 0.8, 'middle'],
            ['cima-direita', bx2 - 4, by1 - 2, 'start'],
            ['cima-esquerda', bx1 + 4, by1 - 2, 'end'],
            ['baixo-direita', bx2 - 4, by2 + alt * 0.8, 'start'],
            ['baixo-esquerda', bx1 + 4, by2 + alt * 0.8, 'end'],
        ];
        let melhor = null;
        opcoes.forEach(([lado, x, y, ancora], ordem) => {
            const esq = p.x + (ancora === 'start' ? x : ancora === 'end' ? x - larg : x - larg / 2);
            const box = [esq - 3, p.y + y - alt * 0.8, esq + larg + 3, p.y + y + alt * 0.25];
            let custo = ordem * 0.5 + (lado === p.rotulo ? -2 : 0); // pequena preferência pelo lado pedido
            const fora = Math.max(0, 8 - box[0]) + Math.max(0, box[2] - (L - 8)) +
                         Math.max(0, 8 - box[1]) + Math.max(0, box[3] - (A - 8));
            custo += fora * 50;
            caixas.forEach((c, j) => { if (j !== i) custo += sobrepoe(box, c) * 0.6; });
            colocados.forEach((c) => { custo += sobrepoe(box, c) * 1.2; });
            caminho.forEach((c) => {
                if (c.x > box[0] && c.x < box[2] && c.y > box[1] && c.y < box[3]) custo += 12;
            });
            if (!melhor || custo < melhor.custo) melhor = { custo, x, y, ancora, box };
        });
        texto.setAttribute('x', melhor.x.toFixed(1));
        texto.setAttribute('y', melhor.y.toFixed(1));
        texto.setAttribute('text-anchor', melhor.ancora);
        colocados.push(melhor.box);
    });
}

// Setinhas ao longo do caminho mostrando o sentido da carreata (longe dos marcadores, para não poluir)
function desenharSetas(caixa, pontos) {
    const rota = caixa.querySelector('.mapa-rota');
    const grupo = caixa.querySelector('.mapa-setas');
    if (!rota || !grupo) return;
    const total = rota.getTotalLength();
    let html = '';
    for (let d = 50; d < total - 30; d += 95) {
        const a = rota.getPointAtLength(d);
        if (pontos.some((p) => Math.hypot(p.x - a.x, p.y - a.y) < 40)) continue;
        const b = rota.getPointAtLength(d + 2);
        const ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
        html += `<path d="M-5 -5.5 L3 0 L-5 5.5" transform="translate(${a.x.toFixed(1)},${a.y.toFixed(1)}) rotate(${ang.toFixed(0)})"/>`;
    }
    grupo.innerHTML = html;
}

// A camionete percorre o trajeto e o Papai Noel joga balas — mais balas perto das comunidades e dos doces.
function animarCamionete(caixa, pontos) {
    const svg = caixa.querySelector('svg');
    const rota = svg.querySelector('.mapa-rota');
    const carro = svg.querySelector('.mapa-camionete');
    const corpo = svg.querySelector('.mapa-camionete-corpo');
    const balas = svg.querySelector('.mapa-balas');
    const total = rota.getTotalLength();
    const duracao = Math.min(55, Math.max(25, total / 90)); // segundos para percorrer o trajeto todo
    const VELOCIDADE = total / duracao;                        // unidades do desenho por segundo
    const PARADA_NO_FIM = 2.5;      // segundos parada na última comunidade antes de recomeçar
    const pontosComEntrega = pontos.filter((p) => p.tipo === 'parada' || p.tipo === 'doces');
    const DOCES = ['🍬', '🍭', '🍫', '🍬'];
    const NS = 'http://www.w3.org/2000/svg';

    let virado = false;
    const posicionar = (dist) => {
        const a = rota.getPointAtLength(Math.max(0, Math.min(total, dist)));
        const b = rota.getPointAtLength(Math.max(0, Math.min(total, dist + 4)));
        if (Math.abs(b.x - a.x) > 0.3) virado = b.x < a.x;
        carro.setAttribute('transform', `translate(${a.x.toFixed(1)},${a.y.toFixed(1)})`);
        corpo.setAttribute('transform', virado ? 'scale(-1,1)' : '');
        return a;
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        posicionar(0);
        return;
    }

    const voando = [];
    const jogarBala = (x, y) => {
        const el = document.createElementNS(NS, 'text');
        el.textContent = DOCES[Math.floor(Math.random() * DOCES.length)];
        el.setAttribute('class', 'mapa-bala');
        balas.appendChild(el);
        const lado = virado ? 1 : -1; // joga para trás da camionete
        voando.push({ el, x, y, vx: (20 + Math.random() * 60) * lado + (Math.random() - 0.5) * 50,
                      vy: -90 - Math.random() * 60, giro: (Math.random() - 0.5) * 540, ang: 0, vida: 0 });
    };

    let visivel = true;
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(([e]) => { visivel = e.isIntersecting; }).observe(svg);
    }

    let tempo = 0, ultimo = null, proximaBala = 0;
    function quadro(agora) {
        const dt = ultimo === null ? 0 : Math.min(0.05, (agora - ultimo) / 1000);
        ultimo = agora;
        if (visivel) {
            tempo = (tempo + dt) % (duracao + PARADA_NO_FIM);
            const a = posicionar(Math.min(tempo, duracao) * VELOCIDADE);

            // Perto de uma comunidade ou de um caminho de doces, joga balas sem parar
            const perto = pontosComEntrega.some((p) => Math.hypot(p.x - a.x, p.y - a.y) < 45);
            proximaBala -= dt;
            if (proximaBala <= 0) {
                const mao = { x: a.x + (virado ? -4 : 4), y: a.y - 54 };
                jogarBala(mao.x, mao.y);
                proximaBala = perto ? 0.1 : 0.4;
            }

            for (let i = voando.length - 1; i >= 0; i--) {
                const b = voando[i];
                b.vida += dt;
                b.vy += 260 * dt;
                b.x += b.vx * dt;
                b.y += b.vy * dt;
                b.ang += b.giro * dt;
                const opac = Math.max(0, 1 - b.vida / 1.3);
                b.el.setAttribute('transform', `translate(${b.x.toFixed(1)},${b.y.toFixed(1)}) rotate(${b.ang.toFixed(0)})`);
                b.el.setAttribute('opacity', opac.toFixed(2));
                if (opac <= 0) { b.el.remove(); voando.splice(i, 1); }
            }
        }
        requestAnimationFrame(quadro);
    }
    requestAnimationFrame(quadro);
}

document.addEventListener('DOMContentLoaded', function () {

    montarGaleria();
    montarMapa();
    aplicarCapas();

    // Lightbox
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightbox-img');
    const closeBtn = document.querySelector('.close-btn');
    const prevBtn = document.getElementById('lightbox-prev');
    const nextBtn = document.getElementById('lightbox-next');

    const galeria = document.getElementById('gallery');
    let galleryImages = [];
    let currentIndex = 0;

    // Contador "12 / 377"
    let contador = null;
    if (lightbox) {
        contador = document.createElement('div');
        contador.className = 'lightbox-contador';
        lightbox.appendChild(contador);
    }
    if (lightboxImg) lightboxImg.draggable = false;

    const fotoUrl = (img) => img.dataset.full || img.src;
    const temMaisNaGaleria = () => !!(galeria && galeria.temMais && galeria.temMais());

    function openLightbox(images, index) {
        galleryImages = images;
        currentIndex = index;
        showImage();
        if (lightbox) lightbox.style.display = 'flex';
        document.body.style.overflow = 'hidden'; // a página de trás não rola
    }

    function showImage() {
        if (!lightboxImg || !galleryImages[currentIndex]) return;
        lightboxImg.src = fotoUrl(galleryImages[currentIndex]);
        lightboxImg.alt = galleryImages[currentIndex].alt;
        if (prevBtn) prevBtn.disabled = currentIndex === 0;
        if (nextBtn) nextBtn.disabled = currentIndex === galleryImages.length - 1 && !temMaisNaGaleria();
        if (contador) {
            const total = (galeria && galeria.totalFotos) || galleryImages.length;
            contador.textContent = `${currentIndex + 1} / ${total}`;
        }
        // Já baixa a anterior e a próxima, para a troca ficar instantânea
        [currentIndex - 1, currentIndex + 1].forEach((i) => {
            if (galleryImages[i]) new Image().src = fotoUrl(galleryImages[i]);
        });
    }

    function navigate(dir) {
        let newIndex = currentIndex + dir;
        // Chegou na última foto carregada? Carrega o próximo lote da galeria e continua
        if (newIndex >= galleryImages.length && galeria && galeria.carregarMais && galeria.carregarMais()) {
            galleryImages = Array.from(galeria.querySelectorAll('.gallery-img'));
        }
        if (newIndex < 0 || newIndex >= galleryImages.length) return false;
        currentIndex = newIndex;
        showImage();
        return true;
    }

    function closeLightbox() {
        if (lightbox) lightbox.style.display = 'none';
        document.body.style.overflow = '';
        if (lightboxImg) lightboxImg.style.transform = lightboxImg.style.opacity = lightboxImg.style.transition = '';
    }

    // Troca com animação: a foto sai para um lado e a nova entra pelo outro
    let animando = false;
    function deslizar(dir) {
        if (animando || !lightboxImg) return;
        const temProxima = dir > 0 ? (currentIndex < galleryImages.length - 1 || temMaisNaGaleria()) : currentIndex > 0;
        if (!temProxima) { voltarAoCentro(); return; }
        animando = true;
        lightboxImg.style.transition = 'transform 0.18s ease-in, opacity 0.18s ease-in';
        lightboxImg.style.transform = `translateX(${dir > 0 ? -60 : 60}vw)`;
        lightboxImg.style.opacity = '0';
        setTimeout(() => {
            navigate(dir);
            lightboxImg.style.transition = 'none';
            lightboxImg.style.transform = `translateX(${dir > 0 ? 30 : -30}vw)`;
            void lightboxImg.offsetWidth; // aplica a posição de entrada antes de animar
            lightboxImg.style.transition = 'transform 0.22s ease-out, opacity 0.22s ease-out';
            lightboxImg.style.transform = '';
            lightboxImg.style.opacity = '';
            setTimeout(() => { animando = false; }, 230);
        }, 180);
    }
    function voltarAoCentro() {
        if (!lightboxImg) return;
        lightboxImg.style.transition = 'transform 0.2s ease-out, opacity 0.2s ease-out';
        lightboxImg.style.transform = '';
        lightboxImg.style.opacity = '';
    }

    // Arrastar para o lado (dedo no celular ou mouse) troca de foto; arrastar para baixo fecha.
    let toque = null;
    let acabouDeArrastar = false;
    if (lightbox && lightboxImg) {
        lightbox.addEventListener('pointerdown', (e) => {
            if (animando || e.target.closest('.lightbox-btn, .close-btn')) return;
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            if (window.visualViewport && window.visualViewport.scale > 1.05) return; // com zoom de pinça, deixa mover a foto
            toque = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, direcao: null };
            lightboxImg.style.transition = 'none';
        });
        lightbox.addEventListener('pointermove', (e) => {
            if (!toque || e.pointerId !== toque.id) return;
            toque.dx = e.clientX - toque.x;
            toque.dy = e.clientY - toque.y;
            if (!toque.direcao && Math.hypot(toque.dx, toque.dy) > 10) {
                toque.direcao = Math.abs(toque.dx) > Math.abs(toque.dy) ? 'lado' : 'vertical';
            }
            if (toque.direcao === 'lado') {
                const naPonta = (toque.dx > 0 && currentIndex === 0) ||
                                (toque.dx < 0 && currentIndex === galleryImages.length - 1 && !temMaisNaGaleria());
                lightboxImg.style.transform = `translateX(${toque.dx * (naPonta ? 0.3 : 1)}px)`;
            } else if (toque.direcao === 'vertical' && toque.dy > 0) {
                lightboxImg.style.transform = `translateY(${toque.dy}px)`;
                lightboxImg.style.opacity = String(Math.max(0.3, 1 - toque.dy / 400));
            }
        });
        const soltar = (e) => {
            if (!toque || e.pointerId !== toque.id) return;
            const { dx, dy, direcao } = toque;
            toque = null;
            if (!direcao) return; // foi só um clique
            acabouDeArrastar = true;
            setTimeout(() => { acabouDeArrastar = false; }, 0);
            const limite = Math.min(80, window.innerWidth * 0.15);
            if (direcao === 'lado' && Math.abs(dx) > limite) deslizar(dx < 0 ? 1 : -1);
            else if (direcao === 'vertical' && dy > 120) closeLightbox();
            else voltarAoCentro();
        };
        lightbox.addEventListener('pointerup', soltar);
        lightbox.addEventListener('pointercancel', soltar);

        // Rolagem para o lado no touchpad (dois dedos) ou mouse com rolagem horizontal
        let somaRolagem = 0;
        let rolagemTravada = false;
        let fimDaRolagem = null;
        lightbox.addEventListener('wheel', (e) => {
            if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
            e.preventDefault();
            // Espera o gesto terminar (inércia do touchpad) antes de aceitar outro
            clearTimeout(fimDaRolagem);
            fimDaRolagem = setTimeout(() => { rolagemTravada = false; somaRolagem = 0; }, 220);
            if (rolagemTravada) return;
            somaRolagem += e.deltaX;
            if (Math.abs(somaRolagem) > 60) {
                rolagemTravada = true;
                deslizar(somaRolagem > 0 ? 1 : -1);
            }
        }, { passive: false });
    }

    // Um único listener na galeria: funciona também para as fotos do "Ver mais".
    if (galeria) {
        galeria.addEventListener('click', (e) => {
            const img = e.target.closest('.gallery-img');
            if (!img) return;
            const imgs = Array.from(galeria.querySelectorAll('.gallery-img'));
            openLightbox(imgs, imgs.indexOf(img));
        });
    }

    if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
    if (prevBtn) prevBtn.addEventListener('click', () => navigate(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => navigate(1));

    if (lightbox) {
        lightbox.addEventListener('click', function (e) {
            if (e.target === lightbox && !acabouDeArrastar) closeLightbox();
        });
    }

    document.addEventListener('keydown', function (e) {
        if (!lightbox || lightbox.style.display !== 'flex') return;
        if (e.key === 'Escape') closeLightbox();
        if (e.key === 'ArrowLeft') navigate(-1);
        if (e.key === 'ArrowRight') navigate(1);
    });

    // Menu hamburger
    const hamburger = document.getElementById('hamburger');
    const navLinks = document.getElementById('nav-links');
    if (hamburger && navLinks) {
        hamburger.addEventListener('click', () => navLinks.classList.toggle('open'));
    }

    // Oculta placeholder "Fotos em breve" se a galeria tiver imagens reais
    const gallery = document.getElementById('gallery');
    const emptyGallery = document.querySelector('.empty-gallery');
    if (gallery && emptyGallery && gallery.querySelectorAll('.gallery-img, .gallery-video').length > 0) {
        emptyGallery.style.display = 'none';
    }
});


