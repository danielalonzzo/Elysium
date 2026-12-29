// Carrusel de testimonios de las nueve portadas.
//
// Cada testimonio es un enlace a su página `review-*` y ya está entero en el
// HTML: sin JavaScript se ve el primero y basta. Este script solo los alterna.
// Va aparte de `main.js` a propósito: la portada carga `home.vAAAAMMDD.min.js`,
// que es inmutable, y meter esto ahí obligaría a sacar otro bundle.
//
// El reloj es la animación CSS del indicador (`testimonial-progress`, en el
// <style> de la sección): la barra de la reseña activa se llena en INTERVAL y,
// al terminar, pasa a la siguiente. Así lo que se ve y lo que cuenta nunca se
// desincronizan, y pausar es congelar la animación (`.is-paused`): al soltarla
// sigue donde iba, no vuelve a empezar. Se pausa con el ratón encima, con un
// dedo puesto, con el foco de teclado dentro, con la pestaña oculta y mientras
// el carrusel no está a la vista. Con movimiento reducido no hay animación y no
// avanza solo.
(() => {
    const INTERVAL = 7000;
    const SWIPE = 40;
    const LIFT = 400;
    const VISIBLE = 0.3;

    function setup(root) {
        const slides = [...root.querySelectorAll('.testimonial-slide')];
        const dots = [...root.querySelectorAll('.testimonial-indicators .indicator')];
        if (slides.length < 2) return;

        let index = Math.max(0, slides.findIndex(slide => slide.classList.contains('is-active')));
        const holds = new Set();

        function hold(reason, on) {
            if (on) holds.add(reason);
            else holds.delete(reason);
            root.classList.toggle('is-paused', holds.size > 0);
        }

        function show(next) {
            index = (next + slides.length) % slides.length;
            slides.forEach((slide, n) => {
                const active = n === index;
                slide.classList.toggle('is-active', active);
                if (active) {
                    slide.removeAttribute('aria-hidden');
                    slide.removeAttribute('tabindex');
                } else {
                    slide.setAttribute('aria-hidden', 'true');
                    slide.setAttribute('tabindex', '-1');
                }
            });
            dots.forEach((dot, n) => {
                dot.classList.toggle('active', n === index);
                if (n === index) dot.setAttribute('aria-current', 'true');
                else dot.removeAttribute('aria-current');
            });
        }

        root.style.setProperty('--testimonial-interval', `${INTERVAL}ms`);
        root.addEventListener('animationend', event => {
            if (event.animationName !== 'testimonial-progress') return;
            if (!event.target.closest('.indicator')?.classList.contains('active')) return;
            show(index + 1);
        });

        dots.forEach((dot, n) => dot.addEventListener('click', () => show(n)));

        // El ratón pausa; un toque en pantalla no, o el carrusel se quedaría
        // parado tras tocar un punto hasta tocar en otra parte.
        root.addEventListener('pointerenter', event => {
            if (event.pointerType !== 'touch') hold('pointer', true);
        });
        root.addEventListener('pointerleave', event => {
            if (event.pointerType !== 'touch') hold('pointer', false);
        });
        // Solo el foco de teclado: un clic deja el foco en el botón (Chrome) y
        // el carrusel no volvería a moverse.
        root.addEventListener('focusin', event => {
            let keyboard = true;
            try { keyboard = event.target.matches(':focus-visible'); } catch { /* navegador sin :focus-visible */ }
            hold('focus', keyboard);
        });
        root.addEventListener('focusout', event => {
            if (!root.contains(event.relatedTarget)) hold('focus', false);
        });

        const syncHidden = () => hold('hidden', document.hidden);
        document.addEventListener('visibilitychange', syncHidden);
        syncHidden();

        // Fuera de la vista no corre: quien llega a la sección empieza por la
        // primera reseña con la barra vacía.
        if ('IntersectionObserver' in window) {
            hold('offscreen', true);
            new IntersectionObserver(([entry]) => {
                hold('offscreen', !(entry.isIntersecting && entry.intersectionRatio >= VISIBLE));
            }, { threshold: [0, VISIBLE] }).observe(root);
        }

        // Con el dedo puesto el reloj se para, y espera LIFT al levantarlo. Si la
        // reseña cambia sola en mitad de un toque, Safari de iPhone da por hecho
        // que ese cambio era la respuesta y descarta el clic: el punto no hacía
        // nada y había que tocarlo otra vez.
        let startX = null;
        let lifting = 0;
        function lift() {
            clearTimeout(lifting);
            lifting = setTimeout(() => hold('touch', false), LIFT);
        }
        root.addEventListener('touchstart', event => {
            startX = event.touches[0].clientX;
            clearTimeout(lifting);
            hold('touch', true);
        }, { passive: true });
        root.addEventListener('touchcancel', lift, { passive: true });
        root.addEventListener('touchend', event => {
            lift();
            if (startX === null) return;
            const dx = event.changedTouches[0].clientX - startX;
            startX = null;
            if (Math.abs(dx) >= SWIPE) show(index + (dx < 0 ? 1 : -1));
        }, { passive: true });

        show(index);
        root.classList.add('is-ready');
    }

    function init() {
        document.querySelectorAll('[data-testimonials]').forEach(setup);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
