// Espera o documento carregar completamente
document.addEventListener('DOMContentLoaded', function() {
    
    // Seleciona elementos do DOM
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightbox-img');
    const closeBtn = document.querySelector('.close-btn');
    const galleryImages = document.querySelectorAll('.gallery-img');

    // Adiciona evento de clique em CADA imagem da galeria
    galleryImages.forEach(img => {
        img.addEventListener('click', function() {
            lightbox.style.display = "flex"; // Mostra o modal
            lightboxImg.src = this.src;      // Pega o src da imagem clicada e joga no modal
            lightboxImg.alt = this.alt;
        });
    });

    // Função para fechar o modal
    function closeLightbox() {
        lightbox.style.display = "none";
    }

    // Fecha ao clicar no X
    closeBtn.addEventListener('click', closeLightbox);

    // Fecha ao clicar fora da imagem (no fundo preto)
    lightbox.addEventListener('click', function(e) {
        if (e.target !== lightboxImg) {
            closeLightbox();
        }
    });

    // Fecha ao apertar a tecla ESC
    document.addEventListener('keydown', function(e) {
        if (e.key === "Escape") {
            closeLightbox();
        }
    });
});
