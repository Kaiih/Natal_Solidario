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

document.addEventListener('DOMContentLoaded', function () {

    montarGaleria();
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


