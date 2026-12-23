document.addEventListener('DOMContentLoaded', function () {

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
        lightboxImg.src = galleryImages[currentIndex].src;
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

    const allGalleryImgs = Array.from(document.querySelectorAll('.gallery-img'));
    allGalleryImgs.forEach((img, index) => {
        img.addEventListener('click', () => openLightbox(allGalleryImgs, index));
    });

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
    if (gallery && emptyGallery && gallery.querySelectorAll('.gallery-img').length > 0) {
        emptyGallery.style.display = 'none';
    }
});


