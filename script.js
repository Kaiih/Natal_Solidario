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
    const itens = (window.GALERIAS && window.GALERIAS[ano]) || [];
    if (!itens.length) return;

    const base = `${MIDIA_BASE_URL}${ano}/`;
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

// Mapinha ilustrativo do trajeto: <div id="mapa-carreata"> + window.TRAJETO_CARREATA (ver 2026.html).
// Tipos de ponto: "saida" (casinha com bandeira), "parada" (alfinete numerado),
// "doces" (caminho onde entregamos bastante) e "passagem" (só caminho).
const MAPA_LARGURA = 900;
const MAPA_ALTURA = 520;

function montarMapa() {
    const caixa = document.getElementById('mapa-carreata');
    const pontos = window.TRAJETO_CARREATA;
    if (!caixa || !Array.isArray(pontos) || pontos.length < 2) return;

    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    // Curva suave passando por todos os pontos (Catmull-Rom → Bézier)
    let rota = `M${pontos[0].x},${pontos[0].y}`;
    for (let i = 0; i < pontos.length - 1; i++) {
        const p0 = pontos[i - 1] || pontos[i], p1 = pontos[i], p2 = pontos[i + 1], p3 = pontos[i + 2] || p2;
        const c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6;
        const c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
        rota += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2.x},${p2.y}`;
    }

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

    caixa.innerHTML = `
        <svg viewBox="0 0 ${MAPA_LARGURA} ${MAPA_ALTURA}" role="img" aria-label="Mapa ilustrativo do trajeto da carreata">
            <defs>
                <pattern id="mapa-grade" width="40" height="40" patternUnits="userSpaceOnUse">
                    <path d="M40 0 L0 0 0 40" class="mapa-grade"/>
                </pattern>
            </defs>
            <rect width="${MAPA_LARGURA}" height="${MAPA_ALTURA}" rx="18" class="mapa-fundo"/>
            <rect width="${MAPA_LARGURA}" height="${MAPA_ALTURA}" rx="18" fill="url(#mapa-grade)"/>
            <g class="mapa-bussola" transform="translate(${MAPA_LARGURA - 42},48)">
                <circle r="20"/><path d="M0 -14 L6 4 L0 0 L-6 4 Z"/><text y="-24">N</text>
            </g>
            <text x="24" y="${MAPA_ALTURA - 20}" class="mapa-cidade">Curitiba · PR</text>
            <path d="${rota}" class="mapa-rota-sombra"/>
            <path d="${rota}" class="mapa-rota"/>
            ${marcadores.join('')}
            <g class="mapa-balas"></g>
            ${camionete}
        </svg>
        <ol class="mapa-lista">${lista.join('')}</ol>
        <p class="mapa-legenda"><span>🏠 saída</span><span><b class="mapa-num">1</b> comunidades</span><span>🍬 muitos doces pelo caminho</span><span class="mapa-legenda-passagem">caminho</span></p>
        <p class="mapa-nota">Mapa ilustrativo — as posições são aproximadas.</p>`;

    animarCamionete(caixa, pontos);
}

// A camionete percorre o trajeto e o Papai Noel joga balas — mais balas perto das comunidades e dos doces.
function animarCamionete(caixa, pontos) {
    const svg = caixa.querySelector('svg');
    const rota = svg.querySelector('.mapa-rota');
    const carro = svg.querySelector('.mapa-camionete');
    const corpo = svg.querySelector('.mapa-camionete-corpo');
    const balas = svg.querySelector('.mapa-balas');
    const total = rota.getTotalLength();
    const VELOCIDADE = 70;          // unidades do desenho por segundo
    const PARADA_NO_FIM = 2.5;      // segundos parada na última comunidade antes de recomeçar
    const duracao = total / VELOCIDADE;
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

    let galleryImages = [];
    let currentIndex = 0;

    function openLightbox(images, index) {
        galleryImages = images;
        currentIndex = index;
        showImage();
        if (lightbox) lightbox.style.display = 'flex';
    }

    function showImage() {
        if (!lightboxImg || !galleryImages[currentIndex]) return;
        lightboxImg.src = galleryImages[currentIndex].dataset.full || galleryImages[currentIndex].src;
        lightboxImg.alt = galleryImages[currentIndex].alt;
        if (prevBtn) prevBtn.disabled = currentIndex === 0;
        if (nextBtn) nextBtn.disabled = currentIndex === galleryImages.length - 1;
    }

    function navigate(dir) {
        const newIndex = currentIndex + dir;
        if (newIndex >= 0 && newIndex < galleryImages.length) {
            currentIndex = newIndex;
            showImage();
        }
    }

    function closeLightbox() {
        if (lightbox) lightbox.style.display = 'none';
    }

    // Um único listener na galeria: funciona também para as fotos do "Ver mais".
    const galeria = document.getElementById('gallery');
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
            if (e.target === lightbox) closeLightbox();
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


