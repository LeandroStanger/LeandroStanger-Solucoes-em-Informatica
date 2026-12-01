/**
 * Leandro Stanger — Soluções em Informática
 * script.js — Versão 36.56 (PDF com formatação aprimorada para criptomoedas)
 */
window.carregarDicas = async function() {
    const container = document.getElementById('dicasContainer');
    const button = document.getElementById('carregarDicasBtn');

    if (!container) return;

    try {
        const response = await fetch('servicos/dicas.json', { cache: 'no-store' });
        if (!response.ok) throw new Error('Falha ao carregar dicas (status ' + response.status + ')');

        const dicas = await response.json();
        const cards = Array.isArray(dicas) ? dicas : [];
        if (!cards.length) throw new Error('Nenhuma dica encontrada');

        container.innerHTML = `
            <div class="dicas-grid">
                ${cards.map(dica => `
                    <div class="dica-card">
                        <div class="dica-card__icon"><i class="${dica.icon}"></i></div>
                        <h4>${dica.title}</h4>
                        <p>${dica.description}</p>
                    </div>
                `).join('')}
            </div>
        `;

        if (button) {
            button.innerHTML = '<i class="fa-solid fa-check"></i> Dicas carregadas';
            button.disabled = true;
        }
    } catch (error) {
        console.error('Erro ao carregar as dicas de manutenção:', error);
        container.innerHTML = `
            <div class="dicas-grid">
                <div class="dica-card">
                    <div class="dica-card__icon"><i class="fa-solid fa-circle-exclamation"></i></div>
                    <h4>Não foi possível carregar as dicas</h4>
                    <p>Verifique se o arquivo servicos/dicas.json está presente na pasta do site e tente novamente.</p>
                </div>
            </div>
        `;
    }
};

document.addEventListener('DOMContentLoaded', function() {
    atualizarOpcoesParcelamento(document);

    const contactForm = document.getElementById('contactForm');
    const formResponse = document.getElementById('formResponse');
    const phoneInput = document.getElementById('whatsapp');
    const contactSubmitButton = contactForm && contactForm.querySelector('button[type="submit"]');
    let phoneIti = null;
    const phoneSetupPromise = phoneInput && window.intlTelInput
        ? Promise.all([
            window.intlTelInput.attachUtils(() => import('https://cdn.jsdelivr.net/npm/intl-tel-input@29.5.10/dist/js/utils.js')) || Promise.resolve(),
            import('https://cdn.jsdelivr.net/npm/intl-tel-input@29.5.10/dist/js/locale/pt.js')
        ]).then(function(results) {
            phoneIti = window.intlTelInput(phoneInput, {
                initialCountry: 'br',
                separateDialCode: true,
                nationalMode: true,
                formatAsYouType: true,
                strictMode: true,
                countryNameLocale: 'pt-BR',
                uiTranslations: results[1].default
            });
        })
        : phoneInput
            ? Promise.reject(new Error('A biblioteca de telefone internacional não foi carregada.'))
            : Promise.resolve();

    if (contactSubmitButton && phoneInput) {
        contactSubmitButton.disabled = true;
        phoneSetupPromise.then(function() {
            contactSubmitButton.disabled = false;
        }).catch(function(error) {
            console.error('Não foi possível configurar o campo de telefone:', error);
            if (formResponse) {
                formResponse.textContent = 'Não foi possível carregar a validação do telefone. Atualize a página e tente novamente.';
                formResponse.className = 'form-error';
            }
        });
    }

    if (phoneInput) {
        phoneInput.addEventListener('input', function() {
            phoneInput.setCustomValidity('');
        });
        phoneInput.addEventListener('countrychange', function() {
            phoneInput.setCustomValidity('');
        });
    }

    if (contactForm && formResponse) {
        document.body.addEventListener('htmx:configRequest', function(event) {
            if (event.detail.elt !== contactForm) return;

            // Avoid an unnecessary CORS preflight; Postbag only needs the form fields.
            Object.keys(event.detail.headers).forEach(function(header) {
                if (/^HX-/i.test(header)) {
                    delete event.detail.headers[header];
                }
            });

            if (phoneIti) {
                event.detail.parameters.whatsapp = phoneIti.getNumber();
            }
        });

        document.body.addEventListener('htmx:beforeRequest', function(event) {
            if (event.detail.elt !== contactForm) return;

            formResponse.textContent = '';
            formResponse.className = '';
            if (!phoneIti || !phoneIti.isValidNumber()) {
                phoneInput.setCustomValidity('Digite um número de telefone válido para o país selecionado.');
                phoneInput.reportValidity();
                event.preventDefault();
                return;
            }

            phoneInput.setCustomValidity('');
            if (contactSubmitButton) {
                contactSubmitButton.disabled = true;
                contactSubmitButton.textContent = 'Enviando...';
            }
        });

        document.body.addEventListener('htmx:afterRequest', function(event) {
            if (event.detail.elt !== contactForm) return;

            if (contactSubmitButton) {
                contactSubmitButton.disabled = false;
                contactSubmitButton.textContent = 'Enviar Mensagem';
            }

            let submissionAccepted = false;
            if (event.detail.successful) {
                try {
                    submissionAccepted = JSON.parse(event.detail.xhr.responseText).ok === true;
                } catch (error) {
                    console.error('Resposta inválida do serviço de contato:', error);
                }
            }

            if (submissionAccepted) {
                formResponse.textContent = 'Mensagem enviada com sucesso!';
                formResponse.className = 'form-success';
                contactForm.reset();
                phoneIti.setNumber('');
                return;
            }

            formResponse.textContent = 'Não foi possível confirmar o envio. Verifique sua conexão e se a origem do site está autorizada no serviço de contato.';
            formResponse.className = 'form-error';
        });
    }

    // ============================================================
    // 1. VARIÁVEIS GLOBAIS
    // ============================================================
    let servicosGlobais = [];
    let tipoSelecionado = 'standard';
    let soSelecionado = 'windows';
    let logoDistribuicaoLinuxSelecionado = '';
    let geradorConfigurado = false;
    let servicosExpandidos = false;
    let buscaServicos = '';

    const LOGOS_DISTRIBUICOES_LINUX = [
        'img/formatacao/logo/logo-debian.webp',
        'img/formatacao/logo/logo-endless-os.webp',
        'img/formatacao/logo/logo-fedora.webp',
        'img/formatacao/logo/logo-linux-mint.webp',
        'img/formatacao/logo/logo-ubuntu.webp',
        'img/formatacao/logo/logo-zorin-os.webp'
    ];

    // IDs dos pacotes de jogos que NUNCA devem aparecer na seção de formatação
    const IDS_PACOTES_JOGOS = [72, 73, 74, 78, 79, 80];

    // Cache das cotações (BTC e ETH)
    let cotacaoBitcoinCache = null;
    let cotacaoBitcoinTimestamp = 0;
    let cotacaoEthereumCache = null;
    let cotacaoEthereumTimestamp = 0;
    const CACHE_DURATION = 5 * 60 * 1000; // 5 minutos

    // ============================================================
    // FUNÇÃO GLOBAL PARA OBTER COTAÇÃO DO BITCOIN (COM CACHE)
    // ============================================================
    async function obterCotacaoBitcoin() {
        const agora = Date.now();
        if (cotacaoBitcoinCache && (agora - cotacaoBitcoinTimestamp) < CACHE_DURATION) {
            return cotacaoBitcoinCache;
        }
        try {
            const response = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=brl');
            if (!response.ok) throw new Error('Erro ao buscar cotação BTC');
            const data = await response.json();
            if (data && data.bitcoin && data.bitcoin.brl) {
                cotacaoBitcoinCache = data.bitcoin.brl;
                cotacaoBitcoinTimestamp = agora;
                return cotacaoBitcoinCache;
            } else {
                throw new Error('Resposta inválida BTC');
            }
        } catch (error) {
            console.warn('Erro ao obter cotação do Bitcoin:', error);
            throw error;
        }
    }

    // ============================================================
    // FUNÇÃO GLOBAL PARA OBTER COTAÇÃO DO ETHEREUM (COM CACHE)
    // ============================================================
    async function obterCotacaoEthereum() {
        const agora = Date.now();
        if (cotacaoEthereumCache && (agora - cotacaoEthereumTimestamp) < CACHE_DURATION) {
            return cotacaoEthereumCache;
        }
        try {
            const response = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=brl');
            if (!response.ok) throw new Error('Erro ao buscar cotação ETH');
            const data = await response.json();
            if (data && data.ethereum && data.ethereum.brl) {
                cotacaoEthereumCache = data.ethereum.brl;
                cotacaoEthereumTimestamp = agora;
                return cotacaoEthereumCache;
            } else {
                throw new Error('Resposta inválida ETH');
            }
        } catch (error) {
            console.warn('Erro ao obter cotação do Ethereum:', error);
            throw error;
        }
    }

    // ============================================================
    // 2. MENU MOBILE
    // ============================================================
    const navLinks = document.querySelector('.nav__links');
    const toggleBtn = document.querySelector('.nav__mobile-toggle');

    function toggleMenu(forceClose) {
        if (forceClose === undefined) forceClose = false;
        if (!navLinks) return;
        if (forceClose) {
            navLinks.classList.remove('nav--open');
            document.body.style.overflow = '';
            return;
        }
        const isOpen = navLinks.classList.toggle('nav--open');
        document.body.style.overflow = isOpen ? 'hidden' : '';
    }

    if (toggleBtn) {
        toggleBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            toggleMenu();
        });
    }

    document.addEventListener('click', function(e) {
        if (!navLinks || !toggleBtn) return;
        const target = e.target;
        if (!navLinks.contains(target) && !toggleBtn.contains(target) && navLinks.classList.contains('nav--open')) {
            toggleMenu(true);
        }
    });

    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && navLinks && navLinks.classList.contains('nav--open')) {
            toggleMenu(true);
        }
    });

    // ============================================================
    // 3. SCROLL SUAVE E DESTAQUE DO LINK ATIVO
    // ============================================================
    document.querySelectorAll('a[href^="#"]').forEach(function(anchor) {
        anchor.addEventListener('click', function(e) {
            const targetId = this.getAttribute('href');
            if (targetId === '#') return;
            const target = document.querySelector(targetId);
            if (target) {
                e.preventDefault();
                const topo = target.offsetTop - 80;
                window.scrollTo({ top: topo, behavior: 'smooth' });
                document.querySelectorAll('.nav__link').forEach(function(link) {
                    link.classList.remove('active-link');
                });
                this.classList.add('active-link');
                if (navLinks && navLinks.classList.contains('nav--open')) {
                    toggleMenu(true);
                }
            }
        });
    });

    const sections = document.querySelectorAll('section[id]');
    const navLinksAll = document.querySelectorAll('.nav__link');

    function updateActiveLink(entries) {
        entries.forEach(function(entry) {
            if (entry.isIntersecting) {
                const id = entry.target.getAttribute('id');
                navLinksAll.forEach(function(link) {
                    link.classList.toggle('active-link', link.getAttribute('href') === '#' + id);
                });
            }
        });
    }

    if (sections.length) {
        const observer = new IntersectionObserver(updateActiveLink, {
            root: null,
            rootMargin: '-60px 0px -60% 0px',
            threshold: 0.1
        });
        sections.forEach(function(section) {
            observer.observe(section);
        });
    }

    // ============================================================
    // 3.1. CARROSSEL DE CLIENTES
    // ============================================================
    const clientsCarousel = document.getElementById('clientsCarousel');
    if (clientsCarousel) {
        const clientsRegion = clientsCarousel.closest('.clients');
        const clientSlidesContainer = clientsCarousel.querySelector('.clients__slides');
        const clientPagination = clientsRegion.querySelector('.clients__pagination');
        const clientPreviousButton = clientsCarousel.querySelector('[data-client-previous]');
        const clientNextButton = clientsCarousel.querySelector('[data-client-next]');

        fetch('Clientes/clientes.json')
            .then(function(response) {
                if (!response.ok) throw new Error('Erro ao carregar Clientes/clientes.json');
                return response.json();
            })
            .then(function(data) {
                if (!data || !Array.isArray(data.clientes) || data.clientes.length === 0) {
                    throw new Error('O arquivo de clientes não contém uma lista válida.');
                }

                const clientSlides = [];
                const clientDots = [];
                let activeClientIndex = 0;

                data.clientes.forEach(function(cliente, index) {
                    const slide = document.createElement('article');
                    slide.className = 'clients__slide' + (index === 0 ? ' is-active' : '');
                    slide.setAttribute('data-client-slide', '');
                    slide.setAttribute('aria-roledescription', 'slide');
                    slide.setAttribute('aria-label', (index + 1) + ' de ' + data.clientes.length);
                    slide.hidden = index !== 0;

                    const link = document.createElement('a');
                    link.className = 'clients__link';
                    link.href = cliente.url;
                    link.target = '_blank';
                    link.rel = 'noopener noreferrer';
                    link.setAttribute('aria-label', cliente.descricaoLink);

                    const logoWrap = document.createElement('span');
                    logoWrap.className = 'clients__logo-wrap';
                    const logo = document.createElement('img');
                    logo.src = cliente.logo;
                    logo.alt = cliente.nome;
                    logo.className = 'clients__logo';
                    logo.loading = 'lazy';
                    logo.decoding = 'async';
                    logoWrap.appendChild(logo);

                    const name = document.createElement('span');
                    name.className = 'clients__name';
                    name.textContent = cliente.nome;

                    const description = document.createElement('span');
                    description.className = 'clients__description';
                    const descriptionIcon = document.createElement('i');
                    descriptionIcon.className = cliente.iconeDescricao;
                    descriptionIcon.setAttribute('aria-hidden', 'true');
                    const descriptionText = document.createElement('span');
                    descriptionText.textContent = cliente.descricao;
                    description.append(descriptionIcon, descriptionText);

                    const visit = document.createElement('span');
                    visit.className = 'clients__visit';
                    visit.append(document.createTextNode(cliente.textoLink + ' '));
                    const visitIcon = document.createElement('i');
                    visitIcon.className = 'fa-solid fa-arrow-up-right-from-square';
                    visitIcon.setAttribute('aria-hidden', 'true');
                    visit.appendChild(visitIcon);

                    link.append(logoWrap, name, description, visit);
                    slide.appendChild(link);
                    clientSlidesContainer.appendChild(slide);
                    clientSlides.push(slide);

                    const dot = document.createElement('button');
                    dot.className = 'clients__dot' + (index === 0 ? ' is-active' : '');
                    dot.type = 'button';
                    dot.setAttribute('data-client-dot', String(index));
                    dot.setAttribute('aria-label', 'Mostrar ' + cliente.nome);
                    dot.setAttribute('aria-current', index === 0 ? 'true' : 'false');
                    clientPagination.appendChild(dot);
                    clientDots.push(dot);
                });

                function mostrarCliente(index) {
                    activeClientIndex = (index + clientSlides.length) % clientSlides.length;
                    clientSlides.forEach(function(slide, slideIndex) {
                        const isActive = slideIndex === activeClientIndex;
                        slide.hidden = !isActive;
                        slide.classList.toggle('is-active', isActive);
                    });
                    clientDots.forEach(function(dot, dotIndex) {
                        const isActive = dotIndex === activeClientIndex;
                        dot.classList.toggle('is-active', isActive);
                        dot.setAttribute('aria-current', isActive ? 'true' : 'false');
                    });
                }

                clientPreviousButton.addEventListener('click', function() {
                    mostrarCliente(activeClientIndex - 1);
                });
                clientNextButton.addEventListener('click', function() {
                    mostrarCliente(activeClientIndex + 1);
                });
                clientDots.forEach(function(dot) {
                    dot.addEventListener('click', function() {
                        mostrarCliente(Number(dot.getAttribute('data-client-dot')));
                    });
                });

                if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && clientSlides.length > 1) {
                    let autoplayTimer = window.setInterval(function() {
                        mostrarCliente(activeClientIndex + 1);
                    }, 5000);

                    function pausarAutoplay() {
                        window.clearInterval(autoplayTimer);
                    }

                    function retomarAutoplay() {
                        window.clearInterval(autoplayTimer);
                        autoplayTimer = window.setInterval(function() {
                            mostrarCliente(activeClientIndex + 1);
                        }, 5000);
                    }

                    clientsRegion.addEventListener('mouseenter', pausarAutoplay);
                    clientsRegion.addEventListener('mouseleave', retomarAutoplay);
                    clientsRegion.addEventListener('focusin', pausarAutoplay);
                    clientsRegion.addEventListener('focusout', function(event) {
                        if (!clientsRegion.contains(event.relatedTarget)) retomarAutoplay();
                    });
                }
            })
            .catch(function(error) {
                console.error('Erro ao carregar os clientes:', error);
                clientSlidesContainer.textContent = 'Não foi possível carregar os clientes.';
                clientPreviousButton.disabled = true;
                clientNextButton.disabled = true;
            });
    }

    // ============================================================
    // 4. CARREGAR SERVIÇOS DO JSON
    // ============================================================
    function carregarServicos() {
        return fetch('servicos/servicos.json')
            .then(function(response) {
                if (!response.ok) throw new Error('Erro ao carregar JSON (status ' + response.status + ')');
                return response.json();
            })
            .then(function(data) {
                if (data && data.servicos) {
                    servicosGlobais = data.servicos;
                    renderizarTodosOsCards(servicosGlobais);
                    configurarOrcamentoServicos(servicosGlobais);
                    console.log('✅ Serviços carregados com sucesso! Total: ' + servicosGlobais.length);
                    configurarGeradorPacote();
                    return servicosGlobais;
                } else {
                    throw new Error('JSON inválido: faltando a chave "servicos"');
                }
            })
            .catch(function(error) {
                console.error('❌ Erro ao carregar serviços:', error);
                const grid = document.getElementById('servicesGrid');
                if (grid) {
                    grid.innerHTML = '<p style="color: #e6edf3; text-align: center; padding: 40px;">⚠️ Erro ao carregar os serviços. Verifique o arquivo JSON.</p>';
                }
                return [];
            });
    }

    // ============================================================
    // 5. RENDERIZAR TODOS OS CARDS (COM FILTRO PARA OCULTAR PACOTES DE JOGOS)
    // ============================================================
    function renderizarTodosOsCards(servicos) {
        const servicesGrid = document.getElementById('servicesGrid');
        if (servicesGrid) {
            servicesGrid.innerHTML = '';
            const servicosVisiveis = servicos.filter(function(s) {
                const ehFormatacaoStandardOculta = s.categoria === 'formatacao' &&
                    /^Formatação Standard(?: Plus Prime)?\s*\(/i.test(s.titulo);
                return s.exibir !== false &&
                    IDS_PACOTES_JOGOS.indexOf(s.id) === -1 &&
                    !ehFormatacaoStandardOculta;
            });
            for (let i = servicosVisiveis.length - 1; i > 0; i--) {
                const indiceAleatorio = Math.floor(Math.random() * (i + 1));
                [servicosVisiveis[i], servicosVisiveis[indiceAleatorio]] =
                    [servicosVisiveis[indiceAleatorio], servicosVisiveis[i]];
            }
            servicosVisiveis.forEach(function(servico) {
                const card = criarCardServico(servico);
                servicesGrid.appendChild(card);
            });
            aplicarPaginacao();
        }
        const formatacaoGrid = document.getElementById('formatacaoCardsGrid');
        if (formatacaoGrid) {
            renderizarTiposFormatacao(servicos);
        }
        const recoveryGrid = document.getElementById('recoveryGrid');
        if (recoveryGrid) {
            const servicosDados = servicos.filter(function(s) { return s.categoria === 'dados'; });
            recoveryGrid.innerHTML = '';
            servicosDados.forEach(function(servico) {
                const card = criarCardGrande(servico, 'dados');
                recoveryGrid.appendChild(card);
            });
        }
        const cleaningGrid = document.getElementById('cleaningGrid');
        if (cleaningGrid) {
            const servicosLimpeza = servicos.filter(function(s) {
                return (s.categoria === 'limpeza' || s.categoria === 'limpeza_destaque') && IDS_PACOTES_JOGOS.indexOf(s.id) === -1;
            });
            cleaningGrid.innerHTML = '';
            servicosLimpeza.forEach(function(servico) {
                const card = criarCardGrande(servico, 'limpeza');
                cleaningGrid.appendChild(card);
            });
        }
    }

    // ============================================================
    // 6. RENOMEAR TÍTULOS
    // ============================================================
    function renomearTitulo(titulo, categoria, sistema) {
        if (sistema === 'biglinux') {
            return titulo;
        }
        if (categoria === 'pro' || categoria === 'educacional' || categoria === 'enterprise' || categoria === 'premium') {
            return titulo;
        }
        if (categoria === 'formatacao') {
            let novoTitulo = titulo.replace(/Formatação/g, 'Formatação Standard');
            novoTitulo = novoTitulo.replace(/Standard Standard/g, 'Standard');
            novoTitulo = novoTitulo.replace(/com Backup/g, 'Plus');
            novoTitulo = novoTitulo.replace(/Plus\s*\(/g, 'Plus (');
            novoTitulo = novoTitulo.replace(/\s+/g, ' ').trim();
            return novoTitulo;
        } else if (categoria === 'gamer') {
            if (!titulo.includes('Gamer') && !titulo.includes('Pacote de Jogos')) {
                return titulo.replace(/Formatação/g, 'Formatação Gamer');
            }
            return titulo;
        }
        return titulo;
    }

    function obterIconeBrinde(item) {
        const gift = String(item).toLowerCase();
        if (gift.includes('ms office') || gift.includes('office')) return 'fa-file-word';
        if (gift.includes('kaspersky')) return 'fa-shield-halved';
        if (gift.includes('softwares')) return 'fa-download';
        if (gift.includes('suporte')) return 'fa-headset';
        if (gift.includes('instrução')) return 'fa-graduation-cap';
        if (gift.includes('desconto')) return 'fa-percent';
        if (gift.includes('atendimento')) return 'fa-clock';
        if (gift.includes('garantia')) return 'fa-shield-check';
        if (gift.includes('impressora')) return 'fa-print';
        if (gift.includes('limpeza')) return 'fa-broom';
        return 'fa-gift';
    }

    // ============================================================
    // 7. CRIAR CARD PEQUENO (SERVIÇOS GERAIS) - SEM CRIPTO
    // ============================================================
    function criarCardServico(servico) {
        const card = document.createElement('div');
        const isFeatured = servico.badge ? ' service-card--featured' : '';
        const isMaisEscolhido = (servico.badge === '⭐ Mais escolhido') ? ' service-card--mais-escolhido' : '';
        card.className = 'service-card' + isFeatured + isMaisEscolhido;
        card.dataset.category = servico.categoria;

        const titulo = renomearTitulo(servico.titulo, servico.categoria, servico.sistema);
        const badgeHtml = servico.badge ? '<span class="service-card__badge">' + servico.badge + '</span>' : '';

        let brindesHtml = '';
        if (servico.brindes && servico.brindes.length > 0) {
            const itens = servico.brindes.map(function(item) {
                return '<span><i class="fa-solid ' + obterIconeBrinde(item) + '"></i> ' + item + '</span>';
            }).join('');
            brindesHtml = `
                <div class="service-card__gift">
                    <div class="service-card__gift-title">
                        <i class="fa-solid fa-gift"></i> Brindes exclusivos
                    </div>
                    <div class="service-card__gift-list">
                        ${itens}
                    </div>
                </div>
            `;
        }

        let jogosHtml = '';
        if (servico.jogos && servico.jogos.length > 0) {
            const jogosItens = servico.jogos.map(function(jogo) {
                return '<div class="jogo-item"><img src="' + jogo.imagem + '" alt="Jogo" class="jogo-logo" loading="lazy" /></div>';
            }).join('');
            jogosHtml = '<div class="jogos-grid">' + jogosItens + '</div>';
        }

        const suporteRemotoLink = servico.id === 53
            ? '<a href="suporte-remoto/suporte-remoto.html" class="service-card__btn btn btn--outline btn--sm">Conheça o suporte remoto</a>'
            : '';
        const aulasParticularesLink = servico.id === 52
            ? '<a href="aulas-particulares/aula-particular.html" class="service-card__btn btn btn--outline btn--sm">Conheça as aulas particulares</a>'
            : '';
        const pacotesAula = servico.id === 52
            ? [
                { aulas: 1, desconto: 0 },
                { aulas: 10, desconto: 0.15 },
                { aulas: 20, desconto: 0.17 },
                { aulas: 30, desconto: 0.19 },
                { aulas: 40, desconto: 0.22 },
                { aulas: 50, desconto: 0.25 }
            ]
            : [];
        const precoPorAula = pacotesAula.length
            ? parseFloat(servico.preco.replace(/[^0-9,]/g, '').replace(',', '.'))
            : 0;
        const pacotesAulaHtml = pacotesAula.length
            ? '<div class="service-card__lesson-packages" role="group" aria-label="Pacotes de aulas particulares">' +
                pacotesAula.map(function(pacote) {
                    const total = Math.round(precoPorAula * pacote.aulas * (1 - pacote.desconto) * 100) / 100;
                    const selecionada = pacote.aulas === 1;
                    const detalhePreco = pacote.desconto === 0
                        ? formatarMoeda(total)
                        : formatarMoeda(total) + ' · ' +
                            new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 0 }).format(pacote.desconto) +
                            ' de desconto';
                    return '<button class="service-card__lesson-package' +
                        (selecionada ? ' is-active' : '') + '" type="button" data-lessons="' +
                        pacote.aulas + '" data-discount="' + pacote.desconto + '" aria-pressed="' +
                        selecionada + '">' +
                        '<span>' + pacote.aulas + (pacote.aulas === 1 ? ' aula' : ' aulas') + '</span>' +
                        '<small>' + detalhePreco + '</small></button>';
                }).join('') +
                '</div>' +
                '<span class="service-card__lesson-package-detail" data-lesson-package-detail aria-live="polite"></span>'
            : '';

        card.innerHTML =
            '<div class="service-card__header">' +
                '<span class="service-card__icon"><i class="' + servico.icone + '"></i></span>' +
                '<div class="service-card__heading">' +
                    '<h3 class="service-card__title">' + titulo + '</h3>' +
                    badgeHtml +
                '</div>' +
            '</div>' +
            '<div class="service-card__body">' +
                '<p class="service-card__desc">' + servico.descricao + '</p>' +
                pacotesAulaHtml +
                jogosHtml +
                brindesHtml +
            '</div>' +
            '<div class="service-card__footer">' +
                '<span class="service-card__price"' + (pacotesAula.length ? ' data-lesson-package-price' : '') + '></span>' +
            suporteRemotoLink +
            aulasParticularesLink +
            '<a href="https://wa.me/5548996446508?text=' + encodeURIComponent(servico.whatsapp) + '"' +
                (pacotesAula.length ? ' data-lesson-package-link' : '') +
                ' data-quote-whatsapp target="_blank" rel="noopener" class="service-card__btn btn btn--outline btn--sm">' +
            '<i class="fa-brands fa-whatsapp"></i> Falar no WhatsApp' +
            '</a>' +
            '</div>';

        const priceDisplay = card.querySelector('.service-card__price');
        const priceParts = String(servico.preco).split('|');
        priceDisplay.replaceChildren();
        priceParts.forEach(function(pricePart, index) {
            if (index > 0) {
                priceDisplay.append(document.createElement('br'), document.createElement('br'));
            }
            priceDisplay.append(document.createTextNode(pricePart.trim()));
        });

        if (document.getElementById('quoteCart')) {
            const addQuoteButton = document.createElement('button');
            addQuoteButton.className = 'btn btn--primary btn--sm service-card__quote-button';
            addQuoteButton.type = 'button';
            addQuoteButton.dataset.quoteAddService = String(servico.id);
            addQuoteButton.dataset.quoteDefaultLabel = 'Adicionar ' + titulo + ' ao orçamento';
            addQuoteButton.setAttribute('aria-label', addQuoteButton.dataset.quoteDefaultLabel);
            addQuoteButton.title = addQuoteButton.dataset.quoteDefaultLabel;
            addQuoteButton.innerHTML = '<i class="fa-solid fa-plus" aria-hidden="true"></i>';

            const giftNote = document.createElement('span');
            giftNote.className = 'service-card__gift-note';
            giftNote.id = 'quote-gift-note-' + servico.id;
            giftNote.textContent = 'Disponível como brinde. Clique para adicionar unidades pagas extras.';
            giftNote.hidden = true;
            addQuoteButton.setAttribute('aria-describedby', giftNote.id);

            const footer = card.querySelector('.service-card__footer');
            const actions = document.createElement('div');
            actions.className = 'service-card__actions';
            actions.append(addQuoteButton, footer.querySelector('[data-quote-whatsapp]'));
            footer.append(actions, giftNote);
        }

        if (pacotesAula.length) {
            const priceDisplay = card.querySelector('[data-lesson-package-price]');
            const detailDisplay = card.querySelector('[data-lesson-package-detail]');
            const whatsappLink = card.querySelector('[data-lesson-package-link]');

            function selecionarPacote(button) {
                const aulas = Number(button.dataset.lessons);
                const desconto = Number(button.dataset.discount);
                const total = Math.round(precoPorAula * aulas * (1 - desconto) * 100) / 100;
                const economia = Math.round(precoPorAula * aulas * desconto * 100) / 100;
                const precoUnitario = total / aulas;

                card.querySelectorAll('.service-card__lesson-package').forEach(function(opcao) {
                    const selecionada = opcao === button;
                    opcao.classList.toggle('is-active', selecionada);
                    opcao.setAttribute('aria-pressed', String(selecionada));
                });

                priceDisplay.textContent = formatarMoeda(total);
                detailDisplay.textContent = aulas + (aulas === 1 ? ' aula' : ' aulas') +
                    ' · ' + formatarMoeda(precoUnitario) + ' por aula' +
                    (desconto > 0 ? ' · economia de ' + formatarMoeda(economia) : '');
                const mensagem = 'Olá! Gostaria de contratar ' +
                    (aulas === 1 ? '1 aula particular' : 'o pacote de ' + aulas + ' aulas particulares') +
                    ' por ' + formatarMoeda(total) +
                    (desconto > 0 ? ', com ' + Math.round(desconto * 100) + '% de desconto.' : '.');
                whatsappLink.href = 'https://wa.me/5548996446508?text=' + encodeURIComponent(mensagem);
            }

            card.querySelectorAll('.service-card__lesson-package').forEach(function(button) {
                button.addEventListener('click', function() {
                    selecionarPacote(button);
                });
            });
            selecionarPacote(card.querySelector('.service-card__lesson-package[data-lessons="1"]'));
        }

        return card;
    }

    function configurarOrcamentoServicos(servicos) {
        const grid = document.getElementById('servicesGrid');
        const panel = document.getElementById('quoteCart');
        if (!grid || !panel) return;

        const countElement = document.getElementById('quoteCartCount');
        const itemsElement = document.getElementById('quoteCartItems');
        const noteElement = document.getElementById('quoteCartNote');
        const totalElement = document.getElementById('quoteCartTotal');
        const statusElement = document.getElementById('quoteCartStatus');
        const launcher = document.getElementById('quoteLauncher');
        const launcherLabel = document.getElementById('quoteLauncherLabel');
        const generateButton = document.getElementById('quoteGeneratePdf');
        const paymentSelect = document.getElementById('quotePaymentMethod');
        const installmentsGroup = document.getElementById('quoteInstallmentsGroup');
        const installmentsSelect = document.getElementById('quoteInstallments');
        const paymentPreview = document.getElementById('quotePaymentPreview');
        const paymentPreviewSummary = document.getElementById('quotePaymentPreviewSummary');
        const paymentPreviewDetails = document.getElementById('quotePaymentPreviewDetails');
        const serviceById = new Map(servicos.map(function(servico) {
            return [String(servico.id), servico];
        }));
        const quoteItems = new Map();
        let pdfLibraryPromise = null;
        let selectedPayment = null;
        let paymentDetails = null;
        let paymentPreviewRequestId = 0;
        const giftMappings = [
            { pattern: /ms office/i, serviceIds: ['67'] },
            { pattern: /kaspersky premium/i, serviceIds: ['66'] },
            { pattern: /softwares?\s*\(avançado\)/i, serviceIds: ['64'] },
            { pattern: /suporte remoto/i, serviceIds: ['53'] },
            { pattern: /instruç(?:ão|ões)/i, serviceIds: ['52'] },
            { pattern: /instalação de impressora|impressora/i, serviceIds: ['70'] },
            { pattern: /pacote de jogos nível 1/i, serviceIds: ['72'] },
            { pattern: /pacote de jogos nível 2/i, serviceIds: ['73'] },
            { pattern: /pacote de jogos nível 3/i, serviceIds: ['74'] },
            { pattern: /pacote de jogos nível 4/i, serviceIds: ['78'] },
            { pattern: /pacote de jogos nível 5/i, serviceIds: ['79'] },
            { pattern: /pacote de jogos nível 6/i, serviceIds: ['80'] }
        ];

        function parsePrice(priceText) {
            const match = String(priceText).match(/R\$\s*([\d.]+(?:,\d{1,2})?)/);
            if (!match) return null;
            return parseNumberFromBrazilianText(match[1]);
        }

        function parseNumberFromBrazilianText(value) {
            return Number(String(value).replace(/\./g, '').replace(',', '.'));
        }

        function parsePriceOptions(priceText) {
            const text = String(priceText || '');
            const options = [];
            const rangePattern = /R\$\s*([\d.]+(?:,\d{1,2})?)\s*(?:-|a|até)\s*(?:R\$\s*)?([\d.]+(?:,\d{1,2})?)\s*(por\s+(projeto|projetos|hora|horas|mês|meses|mensal|mês))?/gi;
            let match;

            while ((match = rangePattern.exec(text)) !== null) {
                const min = parseNumberFromBrazilianText(match[1]);
                const max = parseNumberFromBrazilianText(match[2]);
                const unitText = (match[3] || '').toLocaleLowerCase('pt-BR');

                let unit = 'serviço(s)';
                let unitKey = 'service';
                if (/^por\s+(hora|horas)/.test(unitText)) {
                    unit = 'hora(s)';
                    unitKey = 'hour';
                } else if (/^por\s+(projeto|projetos)/.test(unitText)) {
                    unit = 'projeto(s)';
                    unitKey = 'project';
                } else if (/^por\s+(mês|meses|mensal)/.test(unitText)) {
                    unit = 'mês(es)';
                    unitKey = 'month';
                }

                options.push({
                    min: min,
                    max: max,
                    unit: unit,
                    unitKey: unitKey
                });
            }

            return options;
        }

        function openPriceSelector(service, card, onConfirm) {
            const options = parsePriceOptions(service.preco);
            if (!options.length) {
                onConfirm(parsePrice(service.preco), /\/h\b/i.test(service.preco) ? 'hora(s)' : 'serviço(s)', '');
                return;
            }

            const existing = document.getElementById('quotePriceSelector');
            if (existing) existing.remove();

            const overlay = document.createElement('div');
            overlay.id = 'quotePriceSelector';
            overlay.className = 'quote-price-selector';
            overlay.setAttribute('role', 'dialog');
            overlay.setAttribute('aria-modal', 'true');
            overlay.setAttribute('aria-labelledby', 'quotePriceSelectorTitle');

            const dialog = document.createElement('div');
            dialog.className = 'quote-price-selector__dialog';

            const header = document.createElement('div');
            header.className = 'quote-price-selector__header';
            const title = document.createElement('h2');
            title.id = 'quotePriceSelectorTitle';
            title.textContent = renomearTitulo(service.titulo, service.categoria, service.sistema);
            const closeButton = document.createElement('button');
            closeButton.type = 'button';
            closeButton.className = 'quote-price-selector__close';
            closeButton.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
            closeButton.setAttribute('aria-label', 'Fechar seleção de preço');
            header.append(title, closeButton);

            const content = document.createElement('div');
            content.className = 'quote-price-selector__content';
            const hint = document.createElement('p');
            hint.textContent = 'Escolha o valor aplicado ao orçamento.';
            content.appendChild(hint);

            let selectedOptionIndex = 0;
            if (options.length > 1) {
                const modes = document.createElement('div');
                modes.className = 'quote-price-selector__modes';
                options.forEach(function(option, index) {
                    const modeLabel = document.createElement('label');
                    modeLabel.className = 'quote-price-selector__mode';
                    const radio = document.createElement('input');
                    radio.type = 'radio';
                    radio.name = 'quote-price-mode';
                    radio.value = String(index);
                    radio.checked = index === 0;
                    const modeText = document.createElement('span');
                    modeText.textContent = formatCurrency(option.min) + ' a ' + formatCurrency(option.max) + ' por ' +
                        (option.unitKey === 'hour' ? 'hora' : option.unitKey === 'project' ? 'projeto' : option.unitKey === 'month' ? 'mês' : 'serviço');
                    modeLabel.append(radio, modeText);
                    modes.appendChild(modeLabel);
                });
                content.appendChild(modes);
            }

            const rangeLimits = document.createElement('div');
            rangeLimits.className = 'quote-price-selector__limits';
            const rangeInput = document.createElement('input');
            rangeInput.type = 'range';
            rangeInput.className = 'quote-price-selector__range';
            rangeInput.step = '0.01';

            const numberWrapper = document.createElement('label');
            numberWrapper.className = 'quote-price-selector__value';
            numberWrapper.textContent = 'Valor selecionado';
            const numberInput = document.createElement('input');
            numberInput.type = 'number';
            numberInput.inputMode = 'decimal';
            numberInput.className = 'quote-price-selector__number';
            numberWrapper.appendChild(numberInput);
            rangeLimits.append(rangeInput, numberWrapper);
            content.appendChild(rangeLimits);

            const preview = document.createElement('strong');
            preview.className = 'quote-price-selector__preview';
            content.appendChild(preview);

            function updateOption() {
                const option = options[selectedOptionIndex];
                rangeInput.min = String(option.min);
                rangeInput.max = String(option.max);
                rangeInput.value = String(option.min);
                numberInput.min = String(option.min);
                numberInput.max = String(option.max);
                numberInput.step = '0.01';
                numberInput.value = String(option.min);
                updatePreview();
            }

            function updatePreview() {
                const option = options[selectedOptionIndex];
                const enteredValue = Number(String(numberInput.value).replace(',', '.'));
                const rawValue = Number.isFinite(enteredValue) ? enteredValue : option.min;
                const value = Math.round(
                    Math.min(option.max, Math.max(option.min, rawValue)) * 100
                ) / 100;
                numberInput.value = value.toFixed(2);
                rangeInput.value = value.toFixed(2);
                preview.textContent = formatCurrency(value) + ' por ' +
                    (option.unitKey === 'hour' ? 'hora' : option.unitKey === 'project' ? 'projeto' : option.unitKey === 'month' ? 'mês' : 'serviço');
            }

            content.querySelectorAll('input[name="quote-price-mode"]').forEach(function(radio) {
                radio.addEventListener('change', function() {
                    selectedOptionIndex = Number(radio.value);
                    updateOption();
                });
            });
            rangeInput.addEventListener('input', function() {
                numberInput.value = rangeInput.value;
                updatePreview();
            });
            numberInput.addEventListener('input', updatePreview);

            const actions = document.createElement('div');
            actions.className = 'quote-price-selector__actions';
            const cancelButton = document.createElement('button');
            cancelButton.type = 'button';
            cancelButton.className = 'btn btn--outline btn--sm';
            cancelButton.textContent = 'Cancelar';
            const confirmButton = document.createElement('button');
            confirmButton.type = 'button';
            confirmButton.className = 'btn btn--primary btn--sm';
            confirmButton.innerHTML = '<i class="fa-solid fa-plus" aria-hidden="true"></i> Adicionar ao orçamento';
            actions.append(cancelButton, confirmButton);

            dialog.append(header, content, actions);
            overlay.appendChild(dialog);
            document.body.appendChild(overlay);
            document.body.style.overflow = 'hidden';
            updateOption();

            function close() {
                overlay.remove();
                document.body.style.overflow = '';
                if (card) card.querySelector('[data-quote-add-service]')?.focus();
            }

            closeButton.addEventListener('click', close);
            cancelButton.addEventListener('click', close);
            overlay.addEventListener('click', function(event) {
                if (event.target === overlay) close();
            });
            confirmButton.addEventListener('click', function() {
                const option = options[selectedOptionIndex];
                const enteredValue = Number(String(numberInput.value).replace(',', '.'));
                const rawValue = Number.isFinite(enteredValue) ? enteredValue : option.min;
                const value = Math.round(
                    Math.min(option.max, Math.max(option.min, rawValue)) * 100
                ) / 100;
                const keySuffix = ':' + option.unitKey + ':' + Math.round(value * 100);
                close();
                onConfirm(value, option.unit, keySuffix);
            });
            document.addEventListener('keydown', function escapeHandler(event) {
                if (event.key === 'Escape') {
                    close();
                    document.removeEventListener('keydown', escapeHandler);
                }
            });
        }

        function formatCurrency(value) {
            return new Intl.NumberFormat('pt-BR', {
                style: 'currency',
                currency: 'BRL'
            }).format(value);
        }

        function getQuoteTotals() {
            const entries = Array.from(quoteItems.values());
            return {
                entries: entries,
                knownTotal: entries.reduce(function(total, item) {
                    return total + (item.unitPrice === null ? 0 : item.unitPrice * item.quantity);
                }, 0),
                hasConsultationPrice: entries.some(function(item) {
                    return item.unitPrice === null;
                })
            };
        }

        function getItemGifts(item) {
            const service = serviceById.get(item.serviceId);
            if (!service || !Array.isArray(service.brindes)) return [];
            return service.brindes.filter(function(gift) {
                return typeof gift === 'string' && gift.trim();
            });
        }

        function getGiftedServiceSources() {
            const sources = new Map();
            quoteItems.forEach(function(item) {
                const sourceService = serviceById.get(item.serviceId);
                if (!sourceService || !Array.isArray(sourceService.brindes)) return;

                sourceService.brindes.forEach(function(gift) {
                    giftMappings.forEach(function(mapping) {
                        if (!mapping.pattern.test(gift)) return;
                        mapping.serviceIds.forEach(function(giftedServiceId) {
                            if (!serviceById.has(giftedServiceId)) return;
                            if (!sources.has(giftedServiceId)) sources.set(giftedServiceId, new Set());
                            sources.get(giftedServiceId).add(item.title);
                        });
                    });
                });
            });
            return sources;
        }

        function getGiftedServiceIds(gift) {
            const serviceIds = new Set();
            giftMappings.forEach(function(mapping) {
                if (!mapping.pattern.test(gift)) return;
                mapping.serviceIds.forEach(function(serviceId) {
                    if (serviceById.has(serviceId)) serviceIds.add(serviceId);
                });
            });
            return Array.from(serviceIds);
        }

        function openGiftQuantityPrompt(service, card, sources, returnFocusTarget) {
            const isGamePackage = IDS_PACOTES_JOGOS.indexOf(Number(service.id)) !== -1;
            let selectedService = service;
            const overlay = document.createElement('div');
            overlay.id = 'quoteGiftQuantityPrompt';
            overlay.className = 'quote-price-selector';
            overlay.setAttribute('role', 'dialog');
            overlay.setAttribute('aria-modal', 'true');
            overlay.setAttribute('aria-labelledby', 'quoteGiftQuantityTitle');

            const dialog = document.createElement('div');
            dialog.className = 'quote-price-selector__dialog';

            const header = document.createElement('div');
            header.className = 'quote-price-selector__header';
            const title = document.createElement('h2');
            title.id = 'quoteGiftQuantityTitle';
            title.textContent = 'Produto disponível como brinde';
            const closeButton = document.createElement('button');
            closeButton.type = 'button';
            closeButton.className = 'quote-price-selector__close';
            closeButton.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
            closeButton.setAttribute('aria-label', 'Fechar');
            header.append(title, closeButton);

            const content = document.createElement('div');
            content.className = 'quote-price-selector__content';
            const hint = document.createElement('p');
            hint.textContent = 'Este item já está incluído como brinde em ' +
                Array.from(sources).join(', ') +
                '. Você pode adicionar unidades extras, cobradas pelo preço normal.';
            const priceNote = document.createElement('p');
            priceNote.textContent = 'Preço normal: ' + selectedService.preco;

            content.appendChild(hint);
            if (isGamePackage) {
                const packageLabel = document.createElement('label');
                packageLabel.className = 'quote-price-selector__value';
                packageLabel.textContent = 'Nível do pacote de jogos';
                const packageSelect = document.createElement('select');
                packageSelect.className = 'quote-price-selector__number';
                IDS_PACOTES_JOGOS.forEach(function(packageId) {
                    const gamePackage = serviceById.get(String(packageId));
                    if (!gamePackage) return;
                    const option = document.createElement('option');
                    option.value = String(gamePackage.id);
                    option.textContent = gamePackage.titulo + ' — ' + gamePackage.preco;
                    packageSelect.appendChild(option);
                });
                packageSelect.value = String(service.id);
                packageSelect.addEventListener('change', function() {
                    selectedService = serviceById.get(packageSelect.value);
                    if (selectedService) {
                        priceNote.textContent = 'Preço normal: ' + selectedService.preco;
                    }
                });
                packageLabel.appendChild(packageSelect);
                content.appendChild(packageLabel);
            }

            const quantityLabel = document.createElement('label');
            quantityLabel.className = 'quote-price-selector__value';
            quantityLabel.textContent = 'Quantidade adicional (paga)';
            const quantityInput = document.createElement('input');
            quantityInput.type = 'number';
            quantityInput.inputMode = 'numeric';
            quantityInput.min = '1';
            quantityInput.step = '1';
            quantityInput.value = '1';
            quantityInput.className = 'quote-price-selector__number';
            quantityLabel.appendChild(quantityInput);
            content.append(priceNote, quantityLabel);

            const actions = document.createElement('div');
            actions.className = 'quote-price-selector__actions';
            const cancelButton = document.createElement('button');
            cancelButton.type = 'button';
            cancelButton.className = 'btn btn--outline btn--sm';
            cancelButton.textContent = 'Cancelar';
            const confirmButton = document.createElement('button');
            confirmButton.type = 'button';
            confirmButton.className = 'btn btn--primary btn--sm';
            confirmButton.textContent = 'Adicionar unidades pagas';
            actions.append(cancelButton, confirmButton);

            dialog.append(header, content, actions);
            overlay.appendChild(dialog);
            document.body.appendChild(overlay);
            document.body.style.overflow = 'hidden';

            function close() {
                overlay.remove();
                document.body.style.overflow = '';
                document.removeEventListener('keydown', escapeHandler);
                if (returnFocusTarget && returnFocusTarget.isConnected) {
                    returnFocusTarget.focus();
                } else if (card) {
                    card.querySelector('[data-quote-add-service]')?.focus();
                }
            }

            function escapeHandler(event) {
                if (event.key === 'Escape') close();
            }

            closeButton.addEventListener('click', close);
            cancelButton.addEventListener('click', close);
            overlay.addEventListener('click', function(event) {
                if (event.target === overlay) close();
            });
            confirmButton.addEventListener('click', function() {
                const quantity = Number(quantityInput.value);
                if (!quantityInput.value || !Number.isSafeInteger(quantity) || quantity < 1) {
                    quantityInput.setCustomValidity('Informe uma quantidade inteira maior que zero.');
                    quantityInput.reportValidity();
                    return;
                }
                quantityInput.setCustomValidity('');
                if (!selectedService) {
                    statusElement.textContent = 'Não foi possível identificar o nível do pacote de jogos.';
                    return;
                }
                close();
                addGiftedServiceAsPaid(selectedService, card, quantity);
            });
            quantityInput.addEventListener('input', function() {
                quantityInput.setCustomValidity('');
            });
            document.addEventListener('keydown', escapeHandler);
        }

        function renderQuote() {
            const quoteTotals = getQuoteTotals();
            const entries = quoteTotals.entries;
            const giftedServiceSources = getGiftedServiceSources();
            const serviceCount = entries.reduce(function(total, item) {
                return total + item.quantity;
            }, 0);
            const knownTotal = quoteTotals.knownTotal;

            countElement.textContent = serviceCount
                ? serviceCount + (serviceCount === 1 ? ' serviço adicionado' : ' serviços adicionados')
                : 'Nenhum serviço adicionado';
            totalElement.textContent = formatCurrency(knownTotal);
            paymentSelect.disabled = entries.length === 0;
            installmentsSelect.disabled = entries.length === 0;
            launcherLabel.textContent = serviceCount + (serviceCount === 1 ? ' serviço' : ' serviços') +
                ' · ' + formatCurrency(knownTotal);
            noteElement.hidden = !quoteTotals.hasConsultationPrice;
            noteElement.textContent = quoteTotals.hasConsultationPrice
                ? 'Total parcial: inclui apenas serviços com preço definido. Itens sob consulta serão avaliados separadamente.'
                : '';
            itemsElement.replaceChildren();

            entries.forEach(function(item) {
                const row = document.createElement('li');
                row.className = 'quote-cart__item';

                const name = document.createElement('span');
                name.className = 'quote-cart__item-name';
                name.textContent = item.title;

                const linePrice = document.createElement('span');
                linePrice.className = 'quote-cart__item-price';
                linePrice.textContent = item.unitPrice === null
                    ? 'Sob consulta'
                    : formatCurrency(item.unitPrice) + ' cada · total ' + formatCurrency(item.unitPrice * item.quantity);

                const controls = document.createElement('div');
                controls.className = 'quote-cart__item-controls';
                const decreaseButton = document.createElement('button');
                decreaseButton.className = 'quote-cart__quantity-button';
                decreaseButton.type = 'button';
                decreaseButton.dataset.quoteQuantityAction = 'decrease';
                decreaseButton.dataset.quoteItemKey = item.key;
                decreaseButton.setAttribute('aria-label', 'Diminuir quantidade de ' + item.title);
                decreaseButton.textContent = '−';
                const quantity = document.createElement('span');
                quantity.textContent = item.quantity + ' ' + item.unitLabel;
                const increaseButton = document.createElement('button');
                increaseButton.className = 'quote-cart__quantity-button';
                increaseButton.type = 'button';
                increaseButton.dataset.quoteQuantityAction = 'increase';
                increaseButton.dataset.quoteItemKey = item.key;
                increaseButton.setAttribute('aria-label', 'Aumentar quantidade de ' + item.title);
                increaseButton.textContent = '+';
                controls.append(decreaseButton, quantity, increaseButton);

                const removeButton = document.createElement('button');
                removeButton.className = 'quote-cart__remove';
                removeButton.type = 'button';
                removeButton.dataset.quoteRemoveItem = item.key;
                removeButton.setAttribute('aria-label', 'Remover ' + item.title + ' do orçamento');
                removeButton.innerHTML = '<i class="fa-solid fa-trash" aria-hidden="true"></i>';

                row.append(name, linePrice, controls, removeButton);
                const gifts = getItemGifts(item);
                if (gifts.length) {
                    const giftBox = document.createElement('div');
                    giftBox.className = 'quote-cart__item-gifts';

                    const giftTitle = document.createElement('strong');
                    giftTitle.className = 'quote-cart__item-gifts-title';
                    const giftTitleIcon = document.createElement('i');
                    giftTitleIcon.className = 'fa-solid fa-gift';
                    giftTitleIcon.setAttribute('aria-hidden', 'true');
                    giftTitle.append(giftTitleIcon, document.createTextNode(' Brindes exclusivos'));

                    const giftList = document.createElement('ul');
                    gifts.forEach(function(gift) {
                        const giftRow = document.createElement('li');
                        const giftIcon = document.createElement('i');
                        giftIcon.className = 'fa-solid ' + obterIconeBrinde(gift);
                        giftIcon.setAttribute('aria-hidden', 'true');
                        const giftName = document.createElement('span');
                        giftName.textContent = gift + ' · ' + item.quantity +
                            (item.quantity === 1 ? ' unidade grátis' : ' unidades grátis');
                        giftRow.append(giftIcon, giftName);
                        getGiftedServiceIds(gift).forEach(function(serviceId) {
                            const addExtraButton = document.createElement('button');
                            addExtraButton.type = 'button';
                            addExtraButton.className = 'btn btn--outline btn--sm quote-cart__gift-extra';
                            addExtraButton.dataset.quoteAddGiftExtra = serviceId;
                            addExtraButton.textContent = 'Adicionar unidade paga';
                            addExtraButton.setAttribute('aria-label', 'Adicionar unidades pagas de ' +
                                serviceById.get(serviceId).titulo + ', além do brinde');
                            giftRow.appendChild(addExtraButton);
                        });
                        giftList.appendChild(giftRow);
                    });
                    giftBox.append(giftTitle, giftList);
                    row.appendChild(giftBox);
                }
                itemsElement.appendChild(row);
            });

            grid.querySelectorAll('[data-quote-add-service]').forEach(function(button) {
                const sources = giftedServiceSources.get(button.dataset.quoteAddService);
                const isGifted = Boolean(sources && sources.size);
                const message = 'Disponível como brinde. Clique para adicionar unidades extras pagas.';
                button.setAttribute('aria-label', isGifted ? message : button.dataset.quoteDefaultLabel);
                button.title = isGifted ? message : button.dataset.quoteDefaultLabel;
                const note = document.getElementById('quote-gift-note-' + button.dataset.quoteAddService);
                if (note) note.hidden = !isGifted;
            });

            if (!entries.length && selectedPayment) {
                selectedPayment = null;
                paymentSelect.value = '';
            }
            refreshPaymentPreview();
        }

        async function refreshPaymentPreview() {
            const requestId = ++paymentPreviewRequestId;
            const quoteTotals = getQuoteTotals();
            paymentDetails = null;
            generateButton.hidden = true;
            generateButton.disabled = true;
            installmentsGroup.hidden = selectedPayment !== 'installment';

            if (!selectedPayment || !quoteTotals.entries.length) {
                paymentPreview.hidden = true;
                return;
            }

            paymentPreview.hidden = false;
            paymentPreviewSummary.textContent = 'Calculando prévia...';
            paymentPreviewDetails.textContent = '';

            try {
                let details;
                if (selectedPayment === 'cash') {
                    details = {
                        method: 'cash',
                        label: 'À vista',
                        summaryText: 'À vista: ' + formatCurrency(quoteTotals.knownTotal),
                        detailText: 'Pagamento em uma única vez.',
                        total: quoteTotals.knownTotal
                    };
                } else if (selectedPayment === 'installment') {
                    const numberOfInstallments = Number(installmentsSelect.value);
                    const result = calcularParcelamento(quoteTotals.knownTotal, numberOfInstallments);
                    details = {
                        method: 'installment',
                        label: 'Parcelado',
                        summaryText: numberOfInstallments + 'x de ' + formatarMoeda(result.valorParcela),
                        detailText: 'Total parcelado: ' + formatarMoeda(result.valorTotalParcelado) +
                            ' · juros: ' + formatarMoeda(result.jurosTotal) +
                            ' · taxa estimada: ' + formatarTaxaJurosMensal(result.taxaJurosMensal) + ' ao mês.',
                        total: result.valorTotalParcelado,
                        installmentCount: numberOfInstallments,
                        installmentAmount: result.valorParcela,
                        interest: result.jurosTotal,
                        monthlyRate: result.taxaJurosMensal
                    };
                } else {
                    if (quoteTotals.knownTotal <= 0) {
                        throw new Error('Não há valores definidos para converter para criptomoeda.');
                    }

                    const isBitcoin = selectedPayment === 'bitcoin';
                    const exchangeRate = isBitcoin
                        ? await obterCotacaoBitcoin()
                        : await obterCotacaoEthereum();
                    if (!Number.isFinite(exchangeRate) || exchangeRate <= 0) {
                        throw new Error('A cotação recebida é inválida. Tente novamente.');
                    }
                    const cryptoAmount = quoteTotals.knownTotal / exchangeRate;
                    details = isBitcoin
                        ? {
                            method: 'bitcoin',
                            label: 'Bitcoin (BTC)',
                            summaryText: formatarBitcoin(cryptoAmount) + ' BTC',
                            detailText: 'Cotação de referência: ' + formatCurrency(exchangeRate) +
                                ' por BTC · equivalente a ' + formatCurrency(quoteTotals.knownTotal) + '.',
                            total: quoteTotals.knownTotal,
                            cryptoAmount: cryptoAmount,
                            exchangeRate: exchangeRate
                        }
                        : {
                            method: 'ethereum',
                            label: 'Ethereum (ETH)',
                            summaryText: formatarEthereum(cryptoAmount) + ' ETH',
                            detailText: 'Cotação de referência: ' + formatCurrency(exchangeRate) +
                                ' por ETH · equivalente a ' + formatCurrency(quoteTotals.knownTotal) + '.',
                            total: quoteTotals.knownTotal,
                            cryptoAmount: cryptoAmount,
                            exchangeRate: exchangeRate
                        };
                }

                if (requestId !== paymentPreviewRequestId) return;
                if (quoteTotals.hasConsultationPrice) {
                    details.detailText += ' Serviços sob consulta não estão incluídos na prévia.';
                }
                details.hasConsultationPrice = quoteTotals.hasConsultationPrice;
                paymentDetails = details;
                paymentPreviewSummary.textContent = details.summaryText;
                paymentPreviewDetails.textContent = details.detailText;
                generateButton.hidden = false;
                generateButton.disabled = false;
            } catch (error) {
                if (requestId !== paymentPreviewRequestId) return;
                paymentPreviewSummary.textContent = 'Não foi possível calcular a prévia.';
                paymentPreviewDetails.textContent = error.message || 'Verifique sua conexão e tente novamente.';
                statusElement.textContent = error.message || 'Não foi possível calcular a prévia do pagamento.';
            }
        }

        function addService(service, card) {
            const giftSources = getGiftedServiceSources().get(String(service.id));
            if (giftSources && giftSources.size) {
                openGiftQuantityPrompt(
                    service,
                    card,
                    giftSources,
                    card && card.querySelector('[data-quote-add-service]')
                );
                return;
            }

            const rangeOptions = parsePriceOptions(service.preco);
            if (rangeOptions.length) {
                openPriceSelector(service, card, function(selectedPrice, selectedUnit, keySuffix) {
                    addConfiguredService(service, card, selectedPrice, selectedUnit, keySuffix);
                });
                return;
            }

            addConfiguredService(
                service,
                card,
                parsePrice(service.preco),
                /\/h\b/i.test(service.preco) ? 'hora(s)' : 'serviço(s)',
                ''
            );
        }

        function addGiftedServiceAsPaid(service, card, quantity) {
            const rangeOptions = parsePriceOptions(service.preco);
            if (rangeOptions.length) {
                openPriceSelector(service, card, function(selectedPrice, selectedUnit, keySuffix) {
                    addConfiguredService(service, card, selectedPrice, selectedUnit, keySuffix, quantity);
                });
                return;
            }

            addConfiguredService(
                service,
                card,
                parsePrice(service.preco),
                /\/h\b/i.test(service.preco) ? 'hora(s)' : 'serviço(s)',
                '',
                quantity
            );
        }

        function addConfiguredService(service, card, configuredPrice, configuredUnit, keySuffix, requestedQuantity) {
            let title = renomearTitulo(service.titulo, service.categoria, service.sistema);
            let unitPrice = configuredPrice;
            let quantity = Number.isSafeInteger(requestedQuantity) && requestedQuantity > 0
                ? requestedQuantity
                : 1;
            let unitLabel = /\/GB\b/i.test(service.preco) ? 'GB' : configuredUnit;
            let key = String(service.id) + keySuffix;

            if (service.id === 52 && card) {
                const selectedPackage = card.querySelector('.service-card__lesson-package.is-active');
                if (selectedPackage) {
                    const lessons = Number(selectedPackage.dataset.lessons);
                    const discount = Number(selectedPackage.dataset.discount);
                    const basePrice = parsePrice(service.preco);
                    const packageTotal = Math.round(basePrice * lessons * (1 - discount) * 100) / 100;
                    title += ' — pacote de ' + lessons + (lessons === 1 ? ' aula' : ' aulas');
                    unitPrice = packageTotal;
                    unitLabel = 'pacote(s)';
                    key += ':aulas-' + lessons;
                }
            }

            const existing = quoteItems.get(key);
            if (existing) {
                existing.quantity += quantity;
            } else {
                quoteItems.set(key, {
                    key: key,
                    serviceId: String(service.id),
                    title: title,
                    unitPrice: unitPrice,
                    quantity: quantity,
                    unitLabel: unitLabel
                });
            }

            const giftedServices = getGiftedServiceSources();
            const hasAvailableGifts = Array.from(giftedServices.values()).some(function(sources) {
                return sources.has(title);
            });
            statusElement.textContent = title + ' adicionado ao orçamento.' +
                (hasAvailableGifts ? ' Produtos incluídos também estão disponíveis como brinde; unidades extras podem ser adicionadas pelo botão do item.' : '');
            panel.hidden = false;
            launcher.hidden = true;
            launcher.setAttribute('aria-expanded', 'true');
            renderQuote();
        }

        function loadPdfLibrary() {
            if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve();
            if (!pdfLibraryPromise) {
                pdfLibraryPromise = new Promise(function(resolve, reject) {
                    const script = document.createElement('script');
                    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
                    script.onload = resolve;
                    script.onerror = function() {
                        pdfLibraryPromise = null;
                        reject(new Error('Não foi possível carregar a biblioteca necessária para gerar o PDF.'));
                    };
                    document.head.appendChild(script);
                });
            }
            return pdfLibraryPromise;
        }

        function generateQuotePdf() {
            const entries = Array.from(quoteItems.values()).map(function(item) {
                return Object.assign({}, item);
            });
            if (!entries.length || !paymentDetails) return;
            const paymentSnapshot = Object.assign({}, paymentDetails);
            const pdfEntries = [];
            entries.forEach(function(item) {
                pdfEntries.push(item);
                getItemGifts(item).forEach(function(gift) {
                    pdfEntries.push({
                        title: 'Brinde: ' + gift,
                        quantity: item.quantity,
                        unitLabel: 'brinde(s)',
                        unitPrice: 0,
                        isGift: true
                    });
                });
            });
            generateButton.disabled = true;
            statusElement.textContent = 'Preparando o PDF do orçamento...';

            loadPdfLibrary()
                .then(function() {
                    if (!window.jspdf || !window.jspdf.jsPDF) {
                        throw new Error('A biblioteca de PDF foi carregada, mas não está disponível.');
                    }

                    const doc = new window.jspdf.jsPDF('p', 'mm', 'a4');
                    const pageWidth = doc.internal.pageSize.getWidth();
                    const pageHeight = doc.internal.pageSize.getHeight();
                    const margin = 18;
                    const rightEdge = pageWidth - margin;
                    const quoteNumber = 'ORC-' + new Date().getFullYear() + '-' +
                        String(Math.floor(Math.random() * 9000) + 1000);
                    const issuedAt = new Date();
                    const expiresAt = new Date(issuedAt);
                    expiresAt.setDate(expiresAt.getDate() + 7);
                    let currentY = 62;

                    function drawTableHeader() {
                        doc.setFillColor(235, 243, 240);
                        doc.rect(margin, currentY, pageWidth - margin * 2, 9, 'F');
                        doc.setFont('helvetica', 'bold');
                        doc.setFontSize(8);
                        doc.setTextColor(25, 55, 48);
                        doc.text('Serviço', margin + 2, currentY + 6);
                        doc.text('Qtd.', 123, currentY + 6, { align: 'right' });
                        doc.text('Unitário', 158, currentY + 6, { align: 'right' });
                        doc.text('Total', rightEdge - 2, currentY + 6, { align: 'right' });
                        currentY += 9;
                    }

                    function nextPage() {
                        doc.addPage();
                        currentY = 20;
                        drawTableHeader();
                    }

                    doc.setFillColor(18, 54, 48);
                    doc.rect(0, 0, pageWidth, 34, 'F');
                    doc.setTextColor(255, 255, 255);
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(19);
                    doc.text('Leandro Stanger', margin, 15);
                    doc.setFont('helvetica', 'normal');
                    doc.setFontSize(9);
                    doc.text('SOLUÇÕES EM INFORMÁTICA', margin, 22);
                    doc.setFontSize(8);
                    doc.text('Nova Veneza - SC  |  WhatsApp (48) 99644-6508', rightEdge, 22, { align: 'right' });

                    doc.setTextColor(30, 30, 30);
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(18);
                    doc.text('ORÇAMENTO DE SERVIÇOS', margin, 46);
                    doc.setFont('helvetica', 'normal');
                    doc.setFontSize(8);
                    doc.setTextColor(100, 100, 100);
                    doc.text('Nº ' + quoteNumber, rightEdge, 43, { align: 'right' });
                    doc.text('Emissão: ' + issuedAt.toLocaleDateString('pt-BR'), rightEdge, 48, { align: 'right' });
                    doc.text('Validade: ' + expiresAt.toLocaleDateString('pt-BR'), rightEdge, 53, { align: 'right' });

                    drawTableHeader();
                    doc.setFont('helvetica', 'normal');
                    doc.setFontSize(8);
                    pdfEntries.forEach(function(item, index) {
                        const serviceLines = doc.splitTextToSize(item.title, 78);
                        const rowHeight = Math.max(10, serviceLines.length * 4 + 4);
                        if (currentY + rowHeight > pageHeight - 22) nextPage();

                        if (item.isGift) {
                            doc.setFillColor(239, 248, 242);
                            doc.rect(margin, currentY, pageWidth - margin * 2, rowHeight, 'F');
                        } else if (index % 2 === 1) {
                            doc.setFillColor(250, 250, 250);
                            doc.rect(margin, currentY, pageWidth - margin * 2, rowHeight, 'F');
                        }
                        doc.setTextColor(item.isGift ? 37 : 35, item.isGift ? 99 : 35, item.isGift ? 64 : 35);
                        doc.text(serviceLines, margin + 2, currentY + 5);
                        const quantityLabel = item.quantity + ' ' + item.unitLabel;
                        doc.text(quantityLabel, 123, currentY + 5, { align: 'right' });
                        doc.text(item.unitPrice === null ? 'Sob consulta' : formatCurrency(item.unitPrice), 158, currentY + 5, { align: 'right' });
                        doc.text(item.unitPrice === null ? 'Sob consulta' : formatCurrency(item.unitPrice * item.quantity), rightEdge - 2, currentY + 5, { align: 'right' });
                        currentY += rowHeight;
                    });

                    const knownTotal = entries.reduce(function(total, item) {
                        return total + (item.unitPrice === null ? 0 : item.unitPrice * item.quantity);
                    }, 0);
                    const hasConsultationPrice = entries.some(function(item) {
                        return item.unitPrice === null;
                    });
                    const paymentDetailLines = doc.splitTextToSize(
                        paymentSnapshot.detailText,
                        pageWidth - margin * 2
                    );
                    if (currentY + 45 > pageHeight - 15) {
                        doc.addPage();
                        currentY = 20;
                    }
                    currentY += 8;
                    doc.setDrawColor(16, 185, 129);
                    doc.line(margin, currentY, rightEdge, currentY);
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(11);
                    doc.setTextColor(25, 55, 48);
                    doc.text(hasConsultationPrice ? 'Total parcial' : 'Total', margin, currentY + 8);
                    doc.text(formatCurrency(knownTotal), rightEdge, currentY + 8, { align: 'right' });
                    if (hasConsultationPrice) {
                        doc.setFont('helvetica', 'normal');
                        doc.setFontSize(8);
                        doc.setTextColor(100, 100, 100);
                        doc.text('Itens sob consulta não estão incluídos no total acima.', margin, currentY + 14);
                    }

                    const paymentY = currentY + (hasConsultationPrice ? 24 : 16);
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(9);
                    doc.setTextColor(25, 55, 48);
                    doc.text('Forma de pagamento: ' + paymentSnapshot.label, margin, paymentY);
                    doc.setFont('helvetica', 'normal');
                    doc.setFontSize(8);
                    doc.setTextColor(60, 60, 60);
                    doc.text(paymentSnapshot.summaryText, margin, paymentY + 5);
                    doc.text(paymentDetailLines, margin, paymentY + 9);

                    const filenameDate = new Intl.DateTimeFormat('pt-BR').format(issuedAt).replace(/\//g, '-');
                    const filenameTime = new Intl.DateTimeFormat('pt-BR', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hourCycle: 'h23'
                    }).format(issuedAt).replace(':', 'h');
                    doc.save('Orçamento de serviço do dia ' + filenameDate + ' às ' + filenameTime + '.pdf');
                    statusElement.textContent = 'PDF do orçamento gerado com sucesso.';
                })
                .catch(function(error) {
                    console.error('Erro ao gerar PDF do orçamento:', error);
                    statusElement.textContent = error.message || 'Não foi possível gerar o PDF. Tente novamente.';
                })
                .finally(function() {
                    generateButton.disabled = !paymentDetails || quoteItems.size === 0;
                });
        }

        grid.addEventListener('click', function(event) {
            const addButton = event.target.closest('[data-quote-add-service]');
            if (!addButton || !grid.contains(addButton)) return;
            const service = serviceById.get(addButton.dataset.quoteAddService);
            if (!service) {
                console.error('Serviço não encontrado para adicionar ao orçamento.');
                statusElement.textContent = 'Não foi possível adicionar este serviço ao orçamento.';
                return;
            }
            addService(service, addButton.closest('.service-card'));
        });

        itemsElement.addEventListener('click', function(event) {
            const giftExtraButton = event.target.closest('[data-quote-add-gift-extra]');
            if (giftExtraButton) {
                const serviceId = giftExtraButton.dataset.quoteAddGiftExtra;
                const service = serviceById.get(serviceId);
                const sources = getGiftedServiceSources().get(serviceId);
                if (!service || !sources || !sources.size) {
                    console.error('Serviço de brinde não encontrado para adicionar unidades extras.');
                    statusElement.textContent = 'Não foi possível adicionar unidades extras deste brinde.';
                    return;
                }
                openGiftQuantityPrompt(service, null, sources, giftExtraButton);
                return;
            }

            const removeButton = event.target.closest('[data-quote-remove-item]');
            if (removeButton) {
                const removedItem = quoteItems.get(removeButton.dataset.quoteRemoveItem);
                quoteItems.delete(removeButton.dataset.quoteRemoveItem);
                if (removedItem) statusElement.textContent = removedItem.title + ' removido do orçamento.';
                renderQuote();
                return;
            }

            const quantityButton = event.target.closest('[data-quote-quantity-action]');
            if (!quantityButton) return;
            const item = quoteItems.get(quantityButton.dataset.quoteItemKey);
            if (!item) return;
            const increased = quantityButton.dataset.quoteQuantityAction === 'increase';
            item.quantity += increased ? 1 : -1;
            if (item.quantity <= 0) {
                quoteItems.delete(item.key);
                statusElement.textContent = item.title + ' removido do orçamento.';
            } else {
                statusElement.textContent = 'Quantidade de ' + item.title + ' atualizada.';
            }
            renderQuote();
        });

        document.getElementById('quoteCartClose').addEventListener('click', function() {
            panel.hidden = true;
            launcher.hidden = quoteItems.size === 0;
            launcher.setAttribute('aria-expanded', 'false');
        });
        document.getElementById('quoteAddMore').addEventListener('click', function() {
            panel.hidden = true;
            launcher.hidden = quoteItems.size === 0;
            launcher.setAttribute('aria-expanded', 'false');
            document.getElementById('servicesGrid').scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        launcher.addEventListener('click', function() {
            panel.hidden = false;
            launcher.hidden = true;
            launcher.setAttribute('aria-expanded', 'true');
        });
        paymentSelect.addEventListener('change', function() {
            selectedPayment = paymentSelect.value || null;
            statusElement.textContent = '';
            refreshPaymentPreview();
        });
        installmentsSelect.addEventListener('change', refreshPaymentPreview);
        generateButton.addEventListener('click', generateQuotePdf);
    }

    // ============================================================
    // 8. MAPA DE BRINDES POR ID (fallback para compatibilidade)
    // ============================================================
    const brindesPorId = {
        29: ['MS Office - Instalação + Licenças para cada pc', '2 Instalações de Softwares (Avançado) por PC'],
        30: ['MS Office - Instalação + Licenças para cada pc', '2 Instalações de Softwares (Avançado) por PC'],
        31: ['MS Office - Instalação + Licenças para cada pc', '2 Instalações de Softwares (Avançado) por PC'],
        32: ['MS Office - Instalação + Licenças para cada pc', '2 Instalações de Softwares (Avançado) por PC'],
        33: ['MS Office - Instalação + Licenças para cada pc', '2 Instalações de Softwares (Avançado) por PC'],
        34: ['MS Office - Instalação + Licenças para cada pc', '2 Instalações de Softwares (Avançado) por PC'],
        23: ['MS Office - Instalação + Licenças para cada pc', '3 Instalações de Softwares (Avançado) por PC'],
        24: ['MS Office - Instalação + Licenças para cada pc', '3 Instalações de Softwares (Avançado) por PC'],
        25: ['MS Office - Instalação + Licenças para cada pc', '3 Instalações de Softwares (Avançado) por PC'],
        26: ['MS Office - Instalação + Licenças para cada pc', '3 Instalações de Softwares (Avançado) por PC'],
        27: ['MS Office - Instalação + Licenças para cada pc', '3 Instalações de Softwares (Avançado) por PC'],
        28: ['MS Office - Instalação + Licenças para cada pc', '3 Instalações de Softwares (Avançado) por PC'],
        20: ['3 Instalações de Softwares (Avançado) por PC'],
        21: ['3 Instalações de Softwares (Avançado) por PC'],
        22: ['3 Instalações de Softwares (Avançado) por PC'],
        57: ['MS Office - Instalação + Licenças para cada pc', 'Kaspersky Premium - Instalação + Licenças para cada pc', '5 Instalações de Softwares (Avançado) por PC', '90 dias de suporte remoto', '3 semanas de instruções', 'Instalação de Impressora para cada PC'],
        58: ['MS Office - Instalação + Licenças para cada pc', 'Kaspersky Premium - Instalação + Licenças para cada pc', '5 Instalações de Softwares (Avançado) por PC', '90 dias de suporte remoto', '3 semanas de instruções', 'Instalação de Impressora para cada PC'],
        59: ['MS Office - Instalação + Licenças para cada pc', 'Kaspersky Premium - Instalação + Licenças para cada pc', '5 Instalações de Softwares (Avançado) por PC', '90 dias de suporte remoto', '3 semanas de instruções', 'Instalação de Impressora para cada PC'],
        60: ['MS Office - Instalação + Licenças para cada pc', 'Kaspersky Premium - Instalação + Licenças para cada pc', '5 Instalações de Softwares (Avançado) por PC', '90 dias de suporte remoto', '3 semanas de instruções', 'Instalação de Impressora para cada PC'],
        61: ['MS Office - Instalação + Licenças para cada pc', 'Kaspersky Premium - Instalação + Licenças para cada pc', '5 Instalações de Softwares (Avançado) por PC', '90 dias de suporte remoto', '3 semanas de instruções', 'Instalação de Impressora para cada PC'],
        62: ['MS Office - Instalação + Licenças para cada pc', 'Kaspersky Premium - Instalação + Licenças para cada pc', '5 Instalações de Softwares (Avançado) por PC', '90 dias de suporte remoto', '3 semanas de instruções', 'Instalação de Impressora para cada PC'],
        35: ['MS Office - Instalação + Licenças para cada pc', 'Kaspersky Premium - Instalação + Licenças para cada pc', '5 Instalações de Softwares (Avançado) por PC', '90 dias de suporte remoto', '3 semanas de instruções', 'Instalação de Impressora para cada PC'],
        36: ['MS Office - Instalação + Licenças para cada pc', 'Kaspersky Premium - Instalação + Licenças para cada pc', '5 Instalações de Softwares (Avançado) por PC', '90 dias de suporte remoto', '3 semanas de instruções', 'Instalação de Impressora para cada PC'],
        37: ['MS Office - Instalação + Licenças para cada pc', 'Kaspersky Premium - Instalação + Licenças para cada pc', '5 Instalações de Softwares (Avançado) por PC', '90 dias de suporte remoto', '3 semanas de instruções', 'Instalação de Impressora para cada PC'],
        38: ['MS Office - Instalação + Licenças para cada pc', 'Kaspersky Premium - Instalação + Licenças para cada pc', '5 Instalações de Softwares (Avançado) por PC', '90 dias de suporte remoto', '3 semanas de instruções', 'Instalação de Impressora para cada PC'],
        39: ['MS Office - Instalação + Licenças para cada pc', 'Kaspersky Premium - Instalação + Licenças para cada pc', '5 Instalações de Softwares (Avançado) por PC', '90 dias de suporte remoto', '3 semanas de instruções', 'Instalação de Impressora para cada PC'],
        40: ['MS Office - Instalação + Licenças para cada pc', 'Kaspersky Premium - Instalação + Licenças para cada pc', '5 Instalações de Softwares (Avançado) por PC', '90 dias de suporte remoto', '3 semanas de instruções', 'Instalação de Impressora para cada PC'],
        51: []
    };

    const idsComBrindeSuporte = [35, 36, 37, 38, 39, 40, 57, 58, 59, 60, 61, 62];

    // ============================================================
    // 9. CRIAR CARD GRANDE (Recuperação, Formatação, Limpeza) - COM BTC E ETH
    // ============================================================
    function criarCardGrande(servico, tipo) {
        const card = document.createElement('div');
        let isPopular = false;
        if (servico.badge && (
                servico.badge === 'Mais popular' ||
                servico.badge === 'Mais completo' ||
                servico.badge === 'Mais procurado' ||
                servico.badge === 'Popular' ||
                servico.badge === 'Pro' ||
                servico.badge === 'Pro Plus' ||
                servico.badge === '⭐ Mais escolhido'
            )) {
            isPopular = true;
        }
        card.className = 'recovery-card' + (isPopular ? ' recovery-card--popular' : '');
        if (tipo === 'dados' || tipo === 'limpeza') {
            card.classList.add('recovery-plan');
        }
        if (servico.badge === '⭐ Mais escolhido') {
            card.classList.add('recovery-card--mais-escolhido');
        }

        const titulo = renomearTitulo(servico.titulo, servico.categoria, servico.sistema);
        const tagHtml = servico.badge
            ? '<span class="recovery-card__tag">' +
                (servico.badge === '⭐ Mais escolhido'
                    ? '<i class="fa-solid fa-star" aria-hidden="true"></i> Mais escolhido'
                    : servico.badge) +
                '</span>'
            : '';

        const priceLabel = servico.preco.includes('/GB') ? 'Apenas' : 'A partir de';

        const precoStr = servico.preco.replace(/[^0-9,]/g, '').replace(',', '.');
        const precoBase = parseFloat(precoStr) || 0;

        let brindesHtml = '';
        const brindesLista = servico.brindes || brindesPorId[servico.id] || [];
        const temSuporte = idsComBrindeSuporte.indexOf(servico.id) !== -1;

        let todosBrindes = [];
        if (brindesLista.length > 0) {
            todosBrindes = todosBrindes.concat(brindesLista);
        }
        if (temSuporte) {
            if (!todosBrindes.some(function(b) { return b.includes('suporte remoto'); })) {
                todosBrindes.push('90 dias de suporte remoto');
            }
            if (!todosBrindes.some(function(b) { return b.includes('instruções'); })) {
                todosBrindes.push('3 semanas de instruções');
            }
        }

        if (todosBrindes.length > 0) {
            const itensBrindeHtml = todosBrindes.map(function(item) {
                return '<span><i class="fa-solid ' + obterIconeBrinde(item) + '" style="color: var(--color-primary-light); margin-right: 4px;"></i> ' + item + '</span>';
            }).join('');

            brindesHtml =
                '<div style="margin-top: 12px; padding: 10px 12px; background: linear-gradient(135deg, rgba(16,185,129,0.12), rgba(16,185,129,0.04)); border-radius: 8px; border-left: 4px solid var(--color-primary-light); text-align: left;">' +
                '<div style="font-weight: 600; color: var(--color-primary-light); font-size: 0.85rem; margin-bottom: 4px;"><i class="fa-solid fa-gift" style="margin-right: 6px;"></i> Brindes exclusivos</div>' +
                '<div style="display: flex; flex-direction: column; gap: 4px; font-size: 0.8rem; color: var(--color-text-secondary);">' +
                itensBrindeHtml +
                '</div>' +
                '</div>';
        }

        // ============================================================
        // HTML DE PAGAMENTO COM QUATRO OPÇÕES (À VISTA, PARCELADO, BTC, ETH)
        // ============================================================
        let paymentHtml = '';
        if (tipo === 'formatacao' || tipo === 'dados' || tipo === 'limpeza') {
            paymentHtml = `
                <div class="payment-options">
                    <div class="payment-toggle">
                        <button class="payment-btn payment-btn--active" data-payment="cash">À Vista</button>
                        <button class="payment-btn" data-payment="installment">Parcelado</button>
                        <button class="payment-btn" data-payment="bitcoin"><i class="fa-brands fa-bitcoin"></i> BTC</button>
                        <button class="payment-btn" data-payment="ethereum"><i class="fa-brands fa-ethereum"></i> ETH</button>
                    </div>
                    <div class="installment-options" style="display: none;">
                        <label for="installment-count">Número de Parcelas:</label>
                        <select class="installment-select">
                            <option value="2">2x</option>
                            <option value="3">3x</option>
                            <option value="4">4x</option>
                            <option value="5">5x</option>
                            <option value="6">6x</option>
                            <option value="7">7x</option>
                            <option value="8">8x</option>
                            <option value="9">9x</option>
                            <option value="10">10x</option>
                            <option value="11">11x</option>
                            <option value="12">12x</option>
                        </select>
                        <small class="installment-rate-note">Simulação estimada: de 2,00% a 3,00% ao mês, conforme o prazo. Não representa a tarifa de uma operadora específica.</small>
                    </div>
                    <div class="payment-display">
                        <span class="payment-total">${formatarMoeda(precoBase)}</span>
                        <span class="payment-detail">à vista</span>
                    </div>
                </div>
            `;
        }

        const windowsLogos = [
            'img/formatacao/logo/logo-windows-10.webp',
            'img/formatacao/logo/logo-windows-11.webp'
        ];
        const logosFormatacao = {
            windows: windowsLogos[Math.floor(Math.random() * windowsLogos.length)],
            linux: logoDistribuicaoLinuxSelecionado || 'img/formatacao/logo/logo-ubuntu.webp',
            mac: 'img/formatacao/logo/logo-mac-os.webp',
            biglinux: 'img/formatacao/logo/logo-biglinux.webp',
            'steam-machine': 'img/formatacao/logo/logo-steam-os.webp',
            'steam-deck': 'img/formatacao/logo/logo-steam-os.webp'
        };
        const logoFormatacao = tipo === 'formatacao' && logosFormatacao[servico.sistema]
            ? '<img class="formatacao-card__logo' + (servico.sistema === 'windows' ? ' formatacao-card__logo--windows' : '') + '" src="' + logosFormatacao[servico.sistema] + '" alt="" aria-hidden="true" loading="eager" />'
            : '<span class="recovery-card__icon"><i class="' + servico.icone + '"></i></span>';

        card.innerHTML =
            '<div class="recovery-card__header">' +
            logoFormatacao +
            '<div class="formatacao-card__heading">' +
            '<h3>' + titulo + '</h3>' +
            tagHtml +
            '</div>' +
            '</div>' +
            '<div class="recovery-card__body">' +
            '<p class="recovery-card__price-label">' + priceLabel + '</p>' +
            '<span class="recovery-card__price" style="display: none;">' + servico.preco + '</span>' +
            paymentHtml +
            '<p class="recovery-card__info">' + servico.descricao + '</p>' +
            brindesHtml +
            '</div>' +
            '<div class="recovery-card__footer">' +
            '<a href="#" class="btn btn--primary btn--sm btn-contratar">' +
            (servico.categoria === 'dados' ? 'Solicitar' : 'Contratar') +
            '</a>' +
            '</div>';

        atualizarOpcoesParcelamento(card);
        configurarPagamentoCard(card, precoBase, titulo, servico);
        configurarBotaoContratar(card, titulo, servico);

        return card;
    }

    // ============================================================
    // 10. FUNÇÕES DE PARCELAMENTO E PAGAMENTO (COM BTC E ETH NOS CARDS)
    // ============================================================
    function formatarMoeda(valor) {
        return 'R$ ' + valor.toFixed(2).replace('.', ',');
    }

    function formatarBitcoin(valorBTC) {
        return '₿ ' + valorBTC.toFixed(8);
    }

    function formatarEthereum(valorETH) {
        return 'Ξ ' + valorETH.toFixed(6);
    }

    function atualizarPrecoCard(card, precoBase) {
        const paymentDisplay = card.querySelector('.payment-display');
        if (!paymentDisplay) return;

        const totalElement = paymentDisplay.querySelector('.payment-total');
        const detailElement = paymentDisplay.querySelector('.payment-detail');
        const activeBtn = card.querySelector('.payment-btn.payment-btn--active');
        const isInstallment = activeBtn && activeBtn.dataset.payment === 'installment';
        const isBitcoin = activeBtn && activeBtn.dataset.payment === 'bitcoin';
        const isEthereum = activeBtn && activeBtn.dataset.payment === 'ethereum';
        const installmentSelect = card.querySelector('.installment-select');

        let valorTotal = precoBase;
        let detailText = 'à vista';

        if (isInstallment && installmentSelect) {
            const numParcelas = parseInt(installmentSelect.value);
            const resultado = calcularParcelamento(precoBase, numParcelas);
            valorTotal = resultado.valorTotalParcelado;
            detailText = numParcelas + 'x de ' + formatarMoeda(resultado.valorParcela) +
                ' (juros: ' + formatarMoeda(resultado.jurosTotal) + ' | taxa estimada: ' +
                formatarTaxaJurosMensal(resultado.taxaJurosMensal) + ' ao mês)';
        } else if (isBitcoin) {
            const valorBTC = parseFloat(card.dataset.bitcoinValue) || 0;
            if (valorBTC > 0) {
                detailText = formatarBitcoin(valorBTC) + ' (cotação atual)';
            } else {
                detailText = 'carregando cotação...';
            }
        } else if (isEthereum) {
            const valorETH = parseFloat(card.dataset.ethereumValue) || 0;
            if (valorETH > 0) {
                detailText = formatarEthereum(valorETH) + ' (cotação atual)';
            } else {
                detailText = 'carregando cotação...';
            }
        }

        if (totalElement) {
            totalElement.textContent = formatarMoeda(valorTotal);
        }
        if (detailElement) {
            detailElement.textContent = detailText;
        }
    }

    function configurarPagamentoCard(card, precoBase, titulo, servico) {
        const toggleButtons = card.querySelectorAll('.payment-btn');
        const installmentOptions = card.querySelector('.installment-options');
        const installmentSelect = card.querySelector('.installment-select');

        if (!toggleButtons.length) return;

        toggleButtons.forEach(function(btn) {
            btn.addEventListener('click', async function() {
                toggleButtons.forEach(function(b) { b.classList.remove('payment-btn--active'); });
                this.classList.add('payment-btn--active');

                const metodo = this.dataset.payment;

                if (metodo === 'installment' && installmentOptions) {
                    installmentOptions.style.display = 'flex';
                } else if (installmentOptions) {
                    installmentOptions.style.display = 'none';
                }

                if (metodo === 'bitcoin') {
                    try {
                        const cotacao = await obterCotacaoBitcoin();
                        const valorBTC = precoBase / cotacao;
                        card.dataset.bitcoinValue = valorBTC;
                        atualizarPrecoCard(card, precoBase);
                    } catch (error) {
                        console.error('Erro ao buscar cotação BTC:', error);
                        alert('Não foi possível obter a cotação do Bitcoin. Tente novamente.');
                        toggleButtons.forEach(function(b) { b.classList.remove('payment-btn--active'); });
                        const btnCash = card.querySelector('.payment-btn[data-payment="cash"]');
                        if (btnCash) btnCash.classList.add('payment-btn--active');
                        if (installmentOptions) installmentOptions.style.display = 'none';
                        atualizarPrecoCard(card, precoBase);
                    }
                } else if (metodo === 'ethereum') {
                    try {
                        const cotacao = await obterCotacaoEthereum();
                        const valorETH = precoBase / cotacao;
                        card.dataset.ethereumValue = valorETH;
                        atualizarPrecoCard(card, precoBase);
                    } catch (error) {
                        console.error('Erro ao buscar cotação ETH:', error);
                        alert('Não foi possível obter a cotação do Ethereum. Tente novamente.');
                        toggleButtons.forEach(function(b) { b.classList.remove('payment-btn--active'); });
                        const btnCash = card.querySelector('.payment-btn[data-payment="cash"]');
                        if (btnCash) btnCash.classList.add('payment-btn--active');
                        if (installmentOptions) installmentOptions.style.display = 'none';
                        atualizarPrecoCard(card, precoBase);
                    }
                } else {
                    // cash ou installment
                    atualizarPrecoCard(card, precoBase);
                }
            });
        });

        if (installmentSelect) {
            installmentSelect.addEventListener('change', function() {
                const isInstallmentActive = card.querySelector('.payment-btn[data-payment="installment"]')?.classList.contains('payment-btn--active');
                if (isInstallmentActive) {
                    atualizarPrecoCard(card, precoBase);
                }
            });
        }

        atualizarPrecoCard(card, precoBase);
    }

    function configurarBotaoContratar(card, titulo, servico) {
        const btn = card.querySelector('.btn-contratar');
        if (!btn) return;

        btn.addEventListener('click', function(e) {
            e.preventDefault();

            const totalElement = card.querySelector('.payment-total');
            const detailElement = card.querySelector('.payment-detail');
            const totalTexto = totalElement ? totalElement.textContent : servico.preco;
            const detalheTexto = detailElement ? detailElement.textContent : '';
            const activeBtn = card.querySelector('.payment-btn.payment-btn--active');
            const metodo = activeBtn ? activeBtn.dataset.payment : 'cash';

            let mensagem = 'Olá! Gostaria de contratar o serviço "' + titulo + '"';
            if (metodo === 'bitcoin') {
                const valorBTC = card.dataset.bitcoinValue ? formatarBitcoin(parseFloat(card.dataset.bitcoinValue)) : '';
                mensagem += ' no valor de ' + totalTexto + ' (' + detalheTexto + ') em Bitcoin.';
                if (valorBTC) {
                    mensagem += ' Equivale a ' + valorBTC + '.';
                }
            } else if (metodo === 'ethereum') {
                const valorETH = card.dataset.ethereumValue ? formatarEthereum(parseFloat(card.dataset.ethereumValue)) : '';
                mensagem += ' no valor de ' + totalTexto + ' (' + detalheTexto + ') em Ethereum.';
                if (valorETH) {
                    mensagem += ' Equivale a ' + valorETH + '.';
                }
            } else {
                mensagem += ' no valor de ' + totalTexto + ' (' + detalheTexto + ').';
            }
            const url = 'https://wa.me/5548996446508?text=' + encodeURIComponent(mensagem);
            window.open(url, '_blank');
        });
    }

    // ============================================================
    // 11. PAGINAÇÃO DOS SERVIÇOS
    // ============================================================
    function aplicarPaginacao() {
        const grid = document.getElementById('servicesGrid');
        if (!grid) return;

        const cards = grid.querySelectorAll('.service-card');
        const cardsVisiveis = Array.from(cards).filter(function(card) {
            return card.dataset.filteredVisible !== 'false';
        });
        const limiteAtual = servicosExpandidos || buscaServicos
            ? cardsVisiveis.length
            : 5;

        const btnContainer = document.getElementById('btnVerTodosContainer');
        if (btnContainer) {
            btnContainer.remove();
        }

        cardsVisiveis.forEach(function(card, index) {
            card.style.display = index < limiteAtual ? 'grid' : 'none';
        });
        cards.forEach(function(card) {
            if (card.dataset.filteredVisible === 'false') {
                card.style.display = 'none';
            }
        });

        if (cardsVisiveis.length > limiteAtual) {
            const container = document.createElement('div');
            container.id = 'btnVerTodosContainer';
            container.style.textAlign = 'center';
            container.style.marginTop = '32px';

            const btn = document.createElement('button');
            btn.className = 'btn btn--primary';
            btn.textContent = 'Ver mais serviços';
            btn.addEventListener('click', function() {
                servicosExpandidos = true;
                aplicarPaginacao();
            });

            container.appendChild(btn);
            grid.parentNode.insertBefore(container, grid.nextSibling);
        }
    }

    // ============================================================
    // 12. FILTROS PRINCIPAIS (com suporte a limpeza_destaque)
    // ============================================================
    function configurarFiltros() {
        const filterTabs = document.querySelectorAll('#filterTabs .filter-tab');
        const servicesGrid = document.getElementById('servicesGrid');
        const serviceSearch = document.getElementById('serviceSearch');
        const clearServiceSearch = document.getElementById('clearServiceSearch');
        const emptyState = document.getElementById('servicesEmptyState');

        if (!servicesGrid) return;

        const categoriasFormatacao = ['formatacao', 'pro', 'educacional', 'enterprise', 'premium'];
        let categoriaSelecionada = 'all';

        function filterServices(category) {
            categoriaSelecionada = category;
            const termosBusca = buscaServicos
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toLocaleLowerCase('pt-BR')
                .trim()
                .split(/\s+/)
                .filter(Boolean);
            const cards = servicesGrid.querySelectorAll('.service-card');
            let quantidadeEncontrada = 0;
            cards.forEach(function(card) {
                const cardCategory = card.dataset.category;
                const correspondeCategoria = category === 'all' ||
                    (category === 'formatacao'
                        ? categoriasFormatacao.indexOf(cardCategory) !== -1
                        : category === 'limpeza'
                            ? cardCategory === 'limpeza' || cardCategory === 'limpeza_destaque'
                            : cardCategory === category);
                const textoCard = card.textContent
                    .normalize('NFD')
                    .replace(/[\u0300-\u036f]/g, '')
                    .toLocaleLowerCase('pt-BR');
                const correspondeBusca = termosBusca.every(function(termo) {
                    return textoCard.includes(termo);
                });
                const mostrar = correspondeCategoria && correspondeBusca;
                if (mostrar) quantidadeEncontrada++;
                card.dataset.filteredVisible = mostrar ? 'true' : 'false';
                card.style.display = mostrar ? 'grid' : 'none';
            });
            servicosExpandidos = false;
            if (emptyState) emptyState.hidden = quantidadeEncontrada > 0;
            aplicarPaginacao();
        }

        filterTabs.forEach(function(tab) {
            tab.addEventListener('click', function() {
                filterTabs.forEach(function(t) { t.classList.remove('filter-tab--active'); });
                this.classList.add('filter-tab--active');
                const filter = this.dataset.filter;
                filterServices(filter);
            });
        });

        if (serviceSearch) {
            serviceSearch.addEventListener('input', function() {
                buscaServicos = serviceSearch.value;
                if (clearServiceSearch) clearServiceSearch.hidden = !buscaServicos;
                filterServices(categoriaSelecionada);
            });
        }

        if (serviceSearch && clearServiceSearch) {
            clearServiceSearch.addEventListener('click', function() {
                serviceSearch.value = '';
                buscaServicos = '';
                clearServiceSearch.hidden = true;
                filterServices(categoriaSelecionada);
                serviceSearch.focus();
            });
        }

        filterServices('all');
    }

    // ============================================================
    // 13. RENDERIZAR TIPOS DE FORMAÇÃO (COM EXCLUSÃO EXPLÍCITA DOS PACOTES DE JOGOS)
    // ============================================================
    function renderizarTiposFormatacao(servicos) {
        if (!servicos || servicos.length === 0) return;

        const servicosFormatacao = servicos.filter(function(s) {
            return (s.categoria === 'formatacao' || s.categoria === 'pro' || s.categoria === 'educacional' || s.categoria === 'gamer' || s.categoria === 'enterprise' || s.categoria === 'premium')
                && s.exibir !== false
                && IDS_PACOTES_JOGOS.indexOf(s.id) === -1;
        });

        servicosFormatacao.forEach(function(s) {
            if (!s.sistema) {
                const tituloLower = s.titulo.toLowerCase();
                if (tituloLower.includes('windows')) s.sistema = 'windows';
                else if (tituloLower.includes('linux')) s.sistema = 'linux';
                else if (tituloLower.includes('mac')) s.sistema = 'mac';
                else if (tituloLower.includes('steam machine')) s.sistema = 'steam-machine';
                else if (tituloLower.includes('steam deck')) s.sistema = 'steam-deck';
                else s.sistema = 'windows';
            }
        });

        const tipo = tipoSelecionado || 'standard';
        const so = soSelecionado || 'windows';

        atualizarFormatacao(servicosFormatacao, tipo, so);
    }

    // ============================================================
    // 14. ATUALIZAR FORMAÇÃO (com filtro extra para pacotes de jogos)
    // ============================================================
    function atualizarFormatacao(servicos, tipo, so) {
        if (so === 'linux') {
            const logosDisponiveis = LOGOS_DISTRIBUICOES_LINUX.filter(function(logo) {
                return logo !== logoDistribuicaoLinuxSelecionado;
            });
            logoDistribuicaoLinuxSelecionado = logosDisponiveis[
                Math.floor(Math.random() * logosDisponiveis.length)
            ];
        }

        let servicosFiltrados = [];
        if (tipo === 'go') {
            servicosFiltrados = servicos.filter(function(s) {
                return s.categoria === 'formatacao' && s.sistema === 'biglinux' && s.exibir !== false && IDS_PACOTES_JOGOS.indexOf(s.id) === -1;
            });
        } else if (tipo === 'standard') {
            servicosFiltrados = servicos.filter(function(s) {
                return s.categoria === 'formatacao' && s.sistema !== 'biglinux' && s.exibir !== false && IDS_PACOTES_JOGOS.indexOf(s.id) === -1;
            });
        } else if (tipo === 'educacional') {
            servicosFiltrados = servicos.filter(function(s) {
                return s.categoria === 'educacional' && s.exibir !== false && IDS_PACOTES_JOGOS.indexOf(s.id) === -1;
            });
        } else if (tipo === 'pro') {
            servicosFiltrados = servicos.filter(function(s) {
                return s.categoria === 'pro' && s.exibir !== false && IDS_PACOTES_JOGOS.indexOf(s.id) === -1;
            });
        } else if (tipo === 'gamer') {
            servicosFiltrados = servicos.filter(function(s) {
                return s.categoria === 'gamer' && s.exibir !== false && IDS_PACOTES_JOGOS.indexOf(s.id) === -1;
            });
        } else if (tipo === 'enterprise') {
            servicosFiltrados = servicos.filter(function(s) {
                return s.categoria === 'enterprise' && s.exibir !== false && IDS_PACOTES_JOGOS.indexOf(s.id) === -1;
            });
        } else if (tipo === 'premium') {
            servicosFiltrados = servicos.filter(function(s) {
                return s.categoria === 'premium' && s.exibir !== false && IDS_PACOTES_JOGOS.indexOf(s.id) === -1;
            });
        }

        servicosFiltrados = servicosFiltrados.map(function(s) {
            const novoTitulo = renomearTitulo(s.titulo, s.categoria, s.sistema);
            return { ...s, titulo: novoTitulo };
        });

        const descricaoEl = document.getElementById('tipoFormatacaoDescricao');
        const section = document.querySelector('.tipos-formatacao-section');
        if (descricaoEl) {
            let descricaoBase = '';
            if (tipo === 'go') {
                descricaoBase = '<strong>Formatação Go</strong> — Sistema Big Linux otimizado para baixo custo e desempenho. Ideal para computadores com recursos limitados. Inclui drivers e ferramentas essenciais.';
                if (section) section.className = 'tipos-formatacao-section fundo-go';
            } else if (tipo === 'standard') {
                descricaoBase = '<strong>Formatação Standard</strong> — Instalação limpa do sistema operacional com drivers essenciais e configurações padrão. Versão <strong>Plus</strong> disponível com backup completo dos seus dados.';
                if (section) section.className = 'tipos-formatacao-section fundo-standard';
            } else if (tipo === 'educacional') {
                descricaoBase = '<strong>Formatação Educacional</strong> — Sistemas otimizados para estudos, com softwares educacionais, Office, ferramentas de produtividade e controle parental disponível. Versão <strong>Plus</strong> com backup e configurações personalizadas.';
                if (section) section.className = 'tipos-formatacao-section fundo-educacional';
            } else if (tipo === 'pro') {
                descricaoBase = '<strong>Formatação Pro</strong> — Sistemas otimizados para uso profissional, edição de imagens, gravação de tela, streaming e produtividade. Configurações de desempenho e estabilidade. Versão <strong>Pro Plus</strong> com backup completo.';
                if (section) section.className = 'tipos-formatacao-section fundo-pro';
            } else if (tipo === 'gamer') {
                descricaoBase = '<strong>Formatação Gamer</strong> — Sistema otimizado para jogos com tweaks de desempenho, drivers atualizados e configurações de baixa latência. Máxima performance para seus jogos!';
                if (section) section.className = 'tipos-formatacao-section fundo-gamer';
            } else if (tipo === 'enterprise') {
                descricaoBase = '<strong>Formatação Enterprise</strong> — Pacotes corporativos para formatação de múltiplos computadores desktop. Ideal para empresas que precisam de padronização e eficiência em escala. Escolha entre planos para até 10, 15 ou 20 PCs, com opções para Windows Enterprise e Linux Desktop. <strong>Exclusivo para estações de trabalho, não para servidores.</strong>';
                if (section) section.className = 'tipos-formatacao-section fundo-enterprise';
            } else if (tipo === 'premium') {
                descricaoBase =
                    '<strong>Formatação Premium</strong> — Pacotes de alto desempenho para empresas que exigem o máximo em estabilidade e produtividade. Escolha entre planos para 1, 3 ou 5 PCs, com opções para Windows Enterprise e Linux Desktop otimizados. ' +
                    '<strong>Exclusivo para estações de trabalho, não para servidores.</strong>';
                if (section) section.className = 'tipos-formatacao-section fundo-premium';
            }
            descricaoEl.innerHTML = descricaoBase;
        }

        const geradorBtn = document.getElementById('abrirGeradorBtn');
        if (geradorBtn) {
            geradorBtn.style.display = (tipo === 'go') ? 'none' : 'inline-flex';
        }

        const mensagemCorp = document.getElementById('mensagemPlanosCorporativos');
        if (mensagemCorp) {
            mensagemCorp.style.display = (tipo === 'enterprise') ? 'block' : 'none';
        }

        const soFilterTabs = document.getElementById('soFilterTabs');
        if (tipo === 'go') {
            if (soFilterTabs) soFilterTabs.innerHTML = '';
        } else {
            const sistemas = [];
            servicosFiltrados.forEach(function(s) {
                if (s.sistema && s.sistema !== 'outros' && sistemas.indexOf(s.sistema) === -1) {
                    sistemas.push(s.sistema);
                }
            });
            if (sistemas.length === 0) sistemas.push('windows');

            const ordem = ['windows', 'linux', 'mac', 'steam-machine', 'steam-deck'];
            sistemas.sort(function(a, b) { return ordem.indexOf(a) - ordem.indexOf(b); });

            if (sistemas.indexOf(so) === -1) {
                soSelecionado = sistemas[0];
            }

            if (soFilterTabs) {
                soFilterTabs.innerHTML = '';
                sistemas.forEach(function(sistema) {
                    const btn = document.createElement('button');
                    btn.className = 'filter-tab' + (sistema === soSelecionado ? ' filter-tab--active' : '');
                    btn.dataset.so = sistema;
                    if (sistema === 'windows') {
                        btn.innerHTML = '<i class="fa-brands fa-windows" aria-hidden="true"></i> Windows';
                    } else if (sistema === 'linux') {
                        btn.innerHTML = '<i class="fa-brands fa-linux" aria-hidden="true"></i> Linux';
                    } else if (sistema === 'mac') {
                        btn.innerHTML = '<i class="fa-brands fa-apple" aria-hidden="true"></i> macOS';
                    } else if (sistema === 'steam-machine') {
                        btn.innerHTML = '<i class="fa-brands fa-steam"></i> Steam Machine';
                    } else if (sistema === 'steam-deck') {
                        btn.innerHTML = '<i class="fa-brands fa-steam"></i> Steam Deck';
                    } else {
                        btn.textContent = sistema.charAt(0).toUpperCase() + sistema.slice(1);
                    }
                    btn.addEventListener('click', function() {
                        soSelecionado = this.dataset.so;
                        const allBtns = soFilterTabs.querySelectorAll('.filter-tab');
                        allBtns.forEach(function(b) { b.classList.remove('filter-tab--active'); });
                        this.classList.add('filter-tab--active');
                        atualizarFormatacao(servicos, tipo, soSelecionado);
                        const pacoteSOModal = document.getElementById('pacoteSOModal');
                        if (pacoteSOModal && typeof atualizarIconeSO === 'function') {
                            atualizarIconeSO(soSelecionado);
                        }
                    });
                    soFilterTabs.appendChild(btn);
                });
            }
        }

        let cardsFiltrados = [];
        if (tipo === 'go') {
            cardsFiltrados = servicosFiltrados;
        } else {
            cardsFiltrados = servicosFiltrados.filter(function(s) {
                return s.sistema === soSelecionado;
            });
        }

        const grid = document.getElementById('formatacaoCardsGrid');
        if (grid) {
            grid.innerHTML = '';
            cardsFiltrados.forEach(function(servico) {
                const card = criarCardGrande(servico, 'formatacao');
                grid.appendChild(card);
            });
            if (cardsFiltrados.length === 0) {
                grid.innerHTML = '<p style="color: var(--color-text-secondary); text-align: center; padding: 40px;">Nenhum serviço disponível para este sistema operacional.</p>';
            }
        }
    }

    // ============================================================
    // 15. TABS DE TIPO
    // ============================================================
    document.addEventListener('click', function(e) {
        const target = e.target.closest('#tipoFormatacaoTabs .filter-tab');
        if (target) {
            const tabs = document.querySelectorAll('#tipoFormatacaoTabs .filter-tab');
            tabs.forEach(function(t) { t.classList.remove('filter-tab--active'); });
            target.classList.add('filter-tab--active');
            tipoSelecionado = target.dataset.tipo;
            if (tipoSelecionado !== 'go') {
                soSelecionado = 'windows';
            } else {
                soSelecionado = null;
            }
            if (servicosGlobais && servicosGlobais.length > 0) {
                renderizarTiposFormatacao(servicosGlobais);
                if (typeof preencherTipoSelect === 'function') {
                    preencherTipoSelect();
                }
            }
        }
    });

    function selecionarAbaFormatacaoPeloHash() {
        const hash = window.location.hash.slice(1);
        if (!hash) return;

        const target = document.getElementById(hash);
        if (target && target.matches('#tipoFormatacaoTabs .filter-tab')) {
            target.click();
        }
    }

    window.addEventListener('hashchange', selecionarAbaFormatacaoPeloHash);
    selecionarAbaFormatacaoPeloHash();

    // ============================================================
    // 16. FUNÇÃO DE DESCONTO ESCALONADO
    // ============================================================
    function calcularDesconto(qtd) {
        if (qtd === 1) return 0;
        if (qtd === 2) return 0.01;
        if (qtd >= 3 && qtd <= 4) return 0.03;
        if (qtd >= 5 && qtd <= 14) return 0.07;
        if (qtd >= 15 && qtd <= 24) return 0.09;
        if (qtd >= 25 && qtd <= 34) return 0.11;
        if (qtd >= 35 && qtd <= 44) return 0.13;
        if (qtd >= 45 && qtd <= 54) return 0.17;
        if (qtd >= 55 && qtd <= 64) return 0.19;
        if (qtd >= 65 && qtd <= 84) return 0.21;
        if (qtd >= 85 && qtd <= 104) return 0.23;
        if (qtd >= 105 && qtd <= 124) return 0.27;
        if (qtd >= 125 && qtd <= 144) return 0.29;
        if (qtd >= 145) return 0.31;
        return 0;
    }

    function formatarPorcentagem(valor) {
        return (valor * 100).toFixed(0) + '%';
    }

    // ============================================================
    // 17. GERADOR DE PACOTE (VERSÃO 36.56 - PDF CORRIGIDO)
    // ============================================================
    function configurarGeradorPacote() {
        if (geradorConfigurado) return;

        const abrirGeradorBtn = document.getElementById('abrirGeradorBtn');
        const modal = document.getElementById('geradorModal');
        const modalOverlay = document.getElementById('modalOverlay');
        const modalClose = document.getElementById('modalClose');
        const pacoteTipoModal = document.getElementById('pacoteTipoModal');
        const pacoteSOModal = document.getElementById('pacoteSOModal');
        const pacoteQuantidadeModal = document.getElementById('pacoteQuantidadeModal');
        const calcularPacoteBtn = document.getElementById('calcularPacoteBtn');
        const pacoteResultadoModal = document.getElementById('pacoteResultadoModal');
        const baseInfoModal = document.getElementById('baseInfoModal');
        const soIcon = document.getElementById('soIcon');
        const tipoIcon = document.getElementById('tipoIcon');

        // Variáveis para controle de nível de jogos (com setas)
        let jogosNivelAtual = 'nivel1';
        let jogosSetaEsq = null;
        let jogosSetaDir = null;
        let jogosNivelLabel = null;
        let jogosNivelContainer = null;

        // Referências para os campos de serviços opcionais
        let limpezaContainer = null;
        let limpezaInput = null;
        let limpezaQtdInput = null;
        let limpezaIndicador = null;
        let limpezaBtnEsquerdo = null;
        let limpezaBtnDireito = null;
        let limpezaQtdWrapper = null;

        let antivirusContainer = null;
        let antivirusQtdInput = null;
        let antivirusSelect = null;
        let antivirusOutroInput = null;
        let antivirusLabelPreco = null;

        let officeContainer = null;
        let officeQtdInput = null;
        let officeSelect = null;
        let officeLabelPreco = null;

        let impressoraContainer = null;
        let impressoraQtdInput = null;
        let impressoraLabelPreco = null;
        let impressoraIndicador = null;
        let impressoraBtnEsquerdo = null;
        let impressoraBtnDireito = null;
        let impressoraQtdWrapper = null;

        let jogosContainer = null;
        let jogosQtdInput = null;
        let jogosIndicador = null;
        let jogosBtnEsquerdo = null;
        let jogosBtnDireito = null;
        let jogosQtdWrapper = null;
        let jogosDescricaoContainer = null;
        let jogosNivelBrinde = null;
        let jogosAtualizarEstado = null;

        let precoLimpeza = 120.00;
        let precoAntivirus = 0.00;
        let precoOffice = 139.90;
        let precoImpressora = 59.90;

        const precosJogos = {
            'nivel1': 59.90,
            'nivel2': 79.90,
            'nivel3': 99.90,
            'nivel4': 119.90,
            'nivel5': 139.90,
            'nivel6': 159.90
        };

        const precosAntivirus = {
            'gratuito': 0.00,
            '360-total-security': 0.00,
            'avg-free': 0.00,
            'avast-free': 0.00,
            'avira-free': 0.00,
            'kaspersky-standard': 99.90,
            'kaspersky-plus': 119.00,
            'kaspersky-premium': 199.90,
            'outro': 0.00
        };

        const precosOffice = {
            'gratuito': 0.00,
            'office': 139.90,
            'libreoffice': 0.00,
            'wps': 0.00,
            'onlyoffice': 0.00,
            'craft-office': 0.00
        };

        const brindeJogosMap = {
            1: 'nivel1',
            2: 'nivel2',
            9: 'nivel2',
            12: 'nivel3',
            13: 'nivel3',
            14: 'nivel3',
            15: 'nivel3',
            16: 'nivel3',
            17: 'nivel3',
            18: 'nivel3',
            19: 'nivel3',
            20: 'nivel3',
            21: 'nivel3',
            22: 'nivel3'
        };

        if (!abrirGeradorBtn || !modal || !pacoteTipoModal || !pacoteSOModal || !pacoteQuantidadeModal || !calcularPacoteBtn) {
            console.warn('Elementos do gerador de pacote não encontrados. Aguardando...');
            return;
        }

        geradorConfigurado = true;

        modal.style.display = 'none';
        modal.style.alignItems = 'center';
        modal.style.justifyContent = 'center';
        const modalContent = document.querySelector('.modal-content--pacote');
        if (modalContent) {
            modalContent.style.padding = '0';
        }

        let metodoPagamento = 'cash';
        let numParcelasSelecionadas = 2;
        let cotacaoBTC = null;
        let cotacaoETH = null;
        const wizardPanels = Array.from(modal.querySelectorAll('[data-wizard-panel]'));
        const wizardIndicators = Array.from(modal.querySelectorAll('[data-wizard-indicator]'));
        const wizardBack = document.getElementById('pacoteWizardBack');
        const wizardNext = document.getElementById('pacoteWizardNext');
        const wizardStatus = document.getElementById('pacoteWizardStatus');
        let etapaWizardAtual = 0;

        function mostrarEtapaWizard(indice, moverFoco) {
            etapaWizardAtual = Math.max(0, Math.min(indice, wizardPanels.length - 1));
            wizardPanels.forEach(function(painel, index) {
                painel.hidden = index !== etapaWizardAtual;
            });
            wizardIndicators.forEach(function(indicador, index) {
                indicador.classList.toggle('is-active', index === etapaWizardAtual);
                indicador.classList.toggle('is-complete', index < etapaWizardAtual);
                if (index === etapaWizardAtual) {
                    indicador.setAttribute('aria-current', 'step');
                } else {
                    indicador.removeAttribute('aria-current');
                }
            });
            if (wizardBack) wizardBack.disabled = etapaWizardAtual === 0;
            if (wizardNext) wizardNext.hidden = etapaWizardAtual === wizardPanels.length - 1;
            if (wizardStatus) wizardStatus.textContent = 'Etapa ' + (etapaWizardAtual + 1) + ' de ' + wizardPanels.length;
            if (modalContent) modalContent.scrollTop = 0;

            if (moverFoco) {
                const titulo = wizardPanels[etapaWizardAtual].querySelector('.pacote-wizard__panel-title');
                if (titulo) titulo.focus({ preventScroll: true });
            }
        }

        function organizarCamposWizard() {
            const campos = [
                [limpezaContainer, 'wizardLimpezaSlot'],
                [jogosContainer, 'wizardJogosSlot'],
                [antivirusContainer, 'wizardAntivirusSlot'],
                [officeContainer, 'wizardOfficeSlot'],
                [impressoraContainer, 'wizardImpressoraSlot']
            ];
            campos.forEach(function(item) {
                const destino = document.getElementById(item[1]);
                if (item[0] && destino) destino.appendChild(item[0]);
            });
        }

        if (wizardBack) {
            wizardBack.addEventListener('click', function() {
                mostrarEtapaWizard(etapaWizardAtual - 1, true);
            });
        }
        if (wizardNext) {
            wizardNext.addEventListener('click', function() {
                mostrarEtapaWizard(etapaWizardAtual + 1, true);
            });
        }

        // ============================================================
        // FUNÇÃO AUXILIAR PARA CRIAR INPUT COM BOTÕES + E -
        // ============================================================
        function criarInputComBotoes(input, minVal, maxVal, step) {
            const wrapper = input.closest('.pacote-modal__input-wrapper');
            if (!wrapper) return;

            const existingBtns = wrapper.querySelectorAll('.pacote-modal__btn-step');
            existingBtns.forEach(function(btn) { btn.remove(); });

            wrapper.classList.add('pacote-modal__input-wrapper--with-buttons');

            const btnMinus = document.createElement('button');
            btnMinus.type = 'button';
            btnMinus.className = 'pacote-modal__btn-step pacote-modal__btn-step--minus';
            btnMinus.innerHTML = '<i class="fa-solid fa-minus"></i>';
            btnMinus.setAttribute('aria-label', 'Diminuir');

            const btnPlus = document.createElement('button');
            btnPlus.type = 'button';
            btnPlus.className = 'pacote-modal__btn-step pacote-modal__btn-step--plus';
            btnPlus.innerHTML = '<i class="fa-solid fa-plus"></i>';
            btnPlus.setAttribute('aria-label', 'Aumentar');

            wrapper.insertBefore(btnMinus, input);
            wrapper.appendChild(btnPlus);

            function atualizarValor(delta) {
                const valorAtual = parseInt(input.value) || 0;
                const max = parseInt(input.getAttribute('max')) || maxVal;
                const min = parseInt(input.getAttribute('min')) || minVal;
                const novoValor = Math.min(Math.max(valorAtual + delta, min), max);
                input.value = novoValor;
                const event = new Event('input', { bubbles: true });
                input.dispatchEvent(event);
                const changeEvent = new Event('change', { bubbles: true });
                input.dispatchEvent(changeEvent);
            }

            btnMinus.addEventListener('click', function(e) {
                e.preventDefault();
                if (!input.disabled) atualizarValor(-1);
            });

            btnPlus.addEventListener('click', function(e) {
                e.preventDefault();
                if (!input.disabled) atualizarValor(1);
            });

            const observer = new MutationObserver(function() {
                let maxAttr = input.getAttribute('max');
                if (maxAttr !== null) {
                    maxVal = parseInt(maxAttr) || 0;
                }
                const current = parseInt(input.value) || 0;
                if (current > maxVal) {
                    input.value = maxVal;
                }
                if (input.dataset.brinde === 'true' && input.dataset.automatico === 'true') {
                    const qtdTotal = parseInt(pacoteQuantidadeModal.value) || 0;
                    if (input.value != qtdTotal) {
                        input.value = qtdTotal;
                    }
                }
            });
            observer.observe(input, { attributes: true, attributeFilter: ['max', 'value'] });

            input.addEventListener('change', function() {
                const current = parseInt(this.value) || 0;
                const max = parseInt(this.getAttribute('max')) || maxVal;
                const min = parseInt(this.getAttribute('min')) || minVal;
                if (current > max) this.value = max;
                if (current < min) this.value = min;
            });
        }

        // ============================================================
        // FUNÇÃO AUXILIAR: OBTER JOGOS POR NÍVEL
        // ============================================================
        function obterJogosPorNivel(nivel) {
            const idMap = {
                'nivel1': 72,
                'nivel2': 73,
                'nivel3': 74,
                'nivel4': 78,
                'nivel5': 79,
                'nivel6': 80
            };
            const id = idMap[nivel];
            if (!id) return [];
            const servico = servicosGlobais.find(function(s) { return s.id === id; });
            return servico && servico.jogos ? servico.jogos : [];
        }

        // ============================================================
        // FUNÇÕES DE VERIFICAÇÃO DE BRINDE
        // ============================================================
        function servicoTemBrindeAntivirus(tipo, so) {
            const resultado = obterServicoBase(tipo, so);
            const servico = resultado.servico;
            if (!servico) return false;
            const brindes = servico.brindes || brindesPorId[servico.id] || [];
            return brindes.some(function(item) {
                return item.toLowerCase().includes('kaspersky') || item.toLowerCase().includes('antivírus');
            });
        }

        function servicoTemBrindeOffice(tipo, so) {
            const resultado = obterServicoBase(tipo, so);
            const servico = resultado.servico;
            if (!servico) return false;
            const brindes = servico.brindes || brindesPorId[servico.id] || [];
            return brindes.some(function(item) {
                return item.toLowerCase().includes('ms office') || item.toLowerCase().includes('office');
            });
        }

        function servicoTemBrindeImpressora(tipo, so) {
            const resultado = obterServicoBase(tipo, so);
            const servico = resultado.servico;
            if (!servico) return false;
            const brindes = servico.brindes || brindesPorId[servico.id] || [];
            return brindes.some(function(item) {
                return item.toLowerCase().includes('impressora');
            });
        }

        function servicoTemBrindeLimpeza(tipo, so) {
            const resultado = obterServicoBase(tipo, so);
            const servico = resultado.servico;
            if (!servico) return false;
            const brindes = servico.brindes || brindesPorId[servico.id] || [];
            return brindes.some(function(item) {
                return item.toLowerCase().includes('limpeza');
            });
        }

        // ============================================================
        // FUNÇÃO PARA ATUALIZAR A UI DO NÍVEL (setas e label)
        // ============================================================
        function atualizarNivelUI() {
            if (!jogosNivelLabel) return;
            const niveis = ['nivel1', 'nivel2', 'nivel3', 'nivel4', 'nivel5', 'nivel6'];
            const idx = niveis.indexOf(jogosNivelAtual);
            if (idx === -1) idx = 0;
            const nomes = {
                'nivel1': 'Nível 1', 'nivel2': 'Nível 2', 'nivel3': 'Nível 3',
                'nivel4': 'Nível 4', 'nivel5': 'Nível 5', 'nivel6': 'Nível 6'
            };
            jogosNivelLabel.textContent = nomes[jogosNivelAtual] || 'Nível 1';
            if (jogosSetaEsq) {
                jogosSetaEsq.style.visibility = (idx === 0) ? 'hidden' : 'visible';
            }
            if (jogosSetaDir) {
                jogosSetaDir.style.visibility = (idx === niveis.length - 1) ? 'hidden' : 'visible';
            }
            if (jogosIndicador && jogosIndicador.textContent === 'Sim') {
                atualizarDescricaoJogos();
            }
            atualizarPrecoJogosLabel();
        }

        // ============================================================
        // FUNÇÃO PARA ATUALIZAR STATUS DE BRINDE DO PACOTE DE JOGOS
        // ============================================================
        function atualizarStatusBrindeJogos() {
            if (!jogosIndicador || !jogosQtdInput) return;
            if (jogosIndicador.textContent !== 'Sim') {
                jogosQtdInput.dataset.brinde = 'false';
                jogosQtdInput.dataset.automatico = 'false';
                return;
            }
            const isBrinde = (jogosNivelBrinde && jogosNivelAtual === jogosNivelBrinde);
            jogosQtdInput.dataset.brinde = isBrinde ? 'true' : 'false';
            jogosQtdInput.dataset.automatico = isBrinde ? 'true' : 'false';
            if (isBrinde) {
                const qtdTotal = parseInt(pacoteQuantidadeModal.value) || 0;
                jogosQtdInput.value = qtdTotal;
                jogosQtdInput.max = qtdTotal;
                jogosQtdInput.disabled = (qtdTotal === 0);
            } else {
                const currentVal = parseInt(jogosQtdInput.value) || 0;
                const maxVal = parseInt(pacoteQuantidadeModal.value) || 0;
                if (currentVal > maxVal) jogosQtdInput.value = maxVal;
                jogosQtdInput.max = maxVal;
                jogosQtdInput.disabled = (maxVal === 0);
            }
            atualizarPrecoJogosLabel();
        }

        // ============================================================
        // FUNÇÃO PARA RESETAR O CAMPO DE JOGOS (estado "Não")
        // ============================================================
        function resetarCampoJogos() {
            if (!jogosContainer) return;
            jogosNivelBrinde = null;
            if (jogosIndicador) {
                jogosIndicador.textContent = 'Não';
                jogosBtnEsquerdo.style.visibility = 'hidden';
                jogosBtnDireito.style.visibility = 'visible';
                jogosQtdWrapper.style.display = 'flex';
                if (jogosDescricaoContainer) jogosDescricaoContainer.style.display = 'none';
                jogosQtdInput.disabled = true;
                jogosQtdInput.value = 0;
                jogosQtdInput.dataset.brinde = 'false';
                jogosQtdInput.dataset.automatico = 'false';
                jogosBtnEsquerdo.disabled = false;
                jogosBtnDireito.disabled = false;
                if (jogosSetaEsq) { jogosSetaEsq.disabled = true; }
                if (jogosSetaDir) { jogosSetaDir.disabled = true; }
                if (jogosNivelContainer) {
                    jogosNivelContainer.style.opacity = '0.5';
                    jogosNivelContainer.style.borderColor = 'var(--color-border)';
                }
            }
            atualizarPrecoJogosLabel();
        }

        // ============================================================
        // FUNÇÃO PARA ATIVAR O TOGGLE (chamada de fora)
        // ============================================================
        function ativarToggleJogos(estado, definirNivel) {
            if (estado === 1) {
                jogosIndicador.textContent = 'Sim';
                jogosBtnEsquerdo.style.visibility = 'visible';
                jogosBtnDireito.style.visibility = 'hidden';
                jogosSetaEsq.disabled = false;
                jogosSetaDir.disabled = false;
                jogosNivelContainer.style.opacity = '1';
                jogosNivelContainer.style.borderColor = 'var(--color-border-light)';
                jogosQtdWrapper.style.display = 'flex';

                if (definirNivel) {
                    jogosNivelAtual = jogosNivelBrinde || 'nivel1';
                    atualizarNivelUI();
                }
                atualizarStatusBrindeJogos();
                atualizarDescricaoJogos();
            } else {
                jogosIndicador.textContent = 'Não';
                jogosBtnEsquerdo.style.visibility = 'hidden';
                jogosBtnDireito.style.visibility = 'visible';
                jogosSetaEsq.disabled = true;
                jogosSetaDir.disabled = true;
                jogosNivelContainer.style.opacity = '0.5';
                jogosNivelContainer.style.borderColor = 'var(--color-border)';
                jogosQtdInput.disabled = true;
                jogosQtdInput.value = 0;
                jogosQtdInput.dataset.brinde = 'false';
                jogosQtdInput.dataset.automatico = 'false';
                if (jogosDescricaoContainer) jogosDescricaoContainer.style.display = 'none';
                atualizarPrecoJogosLabel();
            }
        }

        // ============================================================
        // FUNÇÃO PARA APLICAR BRINDE DE JOGOS (INTELIGENTE)
        // ============================================================
        function aplicarBrindeJogos() {
            if (!jogosContainer) return;
            const resultado = obterServicoBase(pacoteTipoModal.value, pacoteSOModal.value);
            const servicoBase = resultado.servico;
            const nivel = servicoBase ? brindeJogosMap[servicoBase.id] : null;
            jogosNivelBrinde = nivel || null;

            if (nivel) {
                if (jogosIndicador.textContent === 'Não') {
                    ativarToggleJogos(1, true);
                } else {
                    atualizarStatusBrindeJogos();
                }
            } else {
                jogosNivelBrinde = null;
                if (jogosIndicador.textContent === 'Sim') {
                    atualizarStatusBrindeJogos();
                }
            }
            atualizarNivelUI();
        }

        // ============================================================
        // FUNÇÃO PARA DEFINIR OS SERVIÇOS AUTOMATICAMENTE (BRINDES)
        // ============================================================
        function definirServicosAutomaticos(tipo, so) {
            const qtdTotal = parseInt(pacoteQuantidadeModal.value) || 1;

            if (antivirusSelect && antivirusQtdInput) {
                const isPremiumOuEnterprise = (tipo === 'premium' || tipo === 'enterprise');

                if (isPremiumOuEnterprise) {
                    antivirusSelect.value = 'kaspersky-premium';
                    antivirusQtdInput.max = qtdTotal;
                    antivirusQtdInput.value = qtdTotal;
                    antivirusQtdInput.disabled = false;
                    if (antivirusOutroInput) antivirusOutroInput.style.display = 'none';
                    antivirusQtdInput.dataset.automatico = 'true';
                    antivirusQtdInput.dataset.brinde = 'true';
                } else {
                    const temBrindeAV = servicoTemBrindeAntivirus(tipo, so);
                    if (temBrindeAV) {
                        antivirusSelect.value = 'gratuito';
                        antivirusQtdInput.max = qtdTotal;
                        antivirusQtdInput.value = qtdTotal;
                        antivirusQtdInput.disabled = false;
                        if (antivirusOutroInput) antivirusOutroInput.style.display = 'none';
                        antivirusQtdInput.dataset.automatico = 'true';
                        antivirusQtdInput.dataset.brinde = 'true';
                    } else {
                        const valorAtual = parseInt(antivirusQtdInput.value) || 0;
                        if (valorAtual > qtdTotal) antivirusQtdInput.value = qtdTotal;
                        antivirusQtdInput.max = qtdTotal;
                        if (qtdTotal === 0) {
                            antivirusQtdInput.value = 0;
                            antivirusQtdInput.disabled = true;
                        } else {
                            antivirusQtdInput.disabled = false;
                        }
                        antivirusQtdInput.dataset.automatico = 'false';
                        antivirusQtdInput.dataset.brinde = 'false';
                    }
                }
                atualizarPrecoAntivirusLabel();
            }

            if (officeSelect && officeQtdInput) {
                const tiposComBrindeOffice = ['pro', 'educacional', 'premium', 'enterprise'];
                const temBrindeOffice = (tiposComBrindeOffice.indexOf(tipo) !== -1) || servicoTemBrindeOffice(tipo, so);

                if (temBrindeOffice) {
                    officeSelect.value = 'office';
                    officeQtdInput.max = qtdTotal;
                    officeQtdInput.value = qtdTotal;
                    officeQtdInput.disabled = false;
                    officeQtdInput.dataset.automatico = 'true';
                    officeQtdInput.dataset.brinde = 'true';
                } else {
                    const valorAtualOffice = parseInt(officeQtdInput.value) || 0;
                    if (valorAtualOffice > qtdTotal) officeQtdInput.value = qtdTotal;
                    officeQtdInput.max = qtdTotal;
                    if (qtdTotal === 0) {
                        officeQtdInput.value = 0;
                        officeQtdInput.disabled = true;
                    } else {
                        officeQtdInput.disabled = false;
                    }
                    officeQtdInput.dataset.automatico = 'false';
                    officeQtdInput.dataset.brinde = 'false';
                }
                atualizarPrecoOfficeLabel();
            }

            if (impressoraContainer && impressoraBtnEsquerdo && impressoraBtnDireito && impressoraIndicador && impressoraQtdInput) {
                const isPremiumOuEnterprise = (tipo === 'premium' || tipo === 'enterprise');
                const temBrindeImpressora = isPremiumOuEnterprise || servicoTemBrindeImpressora(tipo, so);

                if (temBrindeImpressora) {
                    impressoraIndicador.textContent = 'Sim';
                    impressoraBtnEsquerdo.style.visibility = 'visible';
                    impressoraBtnDireito.style.visibility = 'hidden';
                    impressoraQtdInput.value = qtdTotal;
                    impressoraQtdInput.max = qtdTotal;
                    impressoraQtdInput.disabled = false;
                    impressoraQtdWrapper.style.display = 'flex';
                    impressoraQtdInput.dataset.brinde = 'true';
                    impressoraQtdInput.dataset.automatico = 'true';
                } else {
                    impressoraIndicador.textContent = 'Não';
                    impressoraBtnEsquerdo.style.visibility = 'hidden';
                    impressoraBtnDireito.style.visibility = 'visible';
                    impressoraQtdInput.value = 0;
                    impressoraQtdInput.max = qtdTotal;
                    impressoraQtdInput.disabled = true;
                    impressoraQtdWrapper.style.display = 'none';
                    impressoraQtdInput.dataset.brinde = 'false';
                    impressoraQtdInput.dataset.automatico = 'false';
                }
                atualizarPrecoImpressoraLabel();
            }

            if (limpezaContainer && limpezaBtnEsquerdo && limpezaBtnDireito && limpezaIndicador && limpezaQtdInput) {
                const temBrindeLimpeza = servicoTemBrindeLimpeza(tipo, so);

                if (temBrindeLimpeza) {
                    limpezaIndicador.textContent = 'Sim';
                    limpezaBtnEsquerdo.style.visibility = 'visible';
                    limpezaBtnDireito.style.visibility = 'hidden';
                    limpezaQtdInput.value = qtdTotal;
                    limpezaQtdInput.max = qtdTotal;
                    limpezaQtdInput.disabled = false;
                    limpezaQtdWrapper.style.display = 'flex';
                    limpezaQtdInput.dataset.brinde = 'true';
                    limpezaQtdInput.dataset.automatico = 'true';
                } else {
                    limpezaIndicador.textContent = 'Não';
                    limpezaBtnEsquerdo.style.visibility = 'hidden';
                    limpezaBtnDireito.style.visibility = 'visible';
                    limpezaQtdInput.value = 0;
                    limpezaQtdInput.max = qtdTotal;
                    limpezaQtdInput.disabled = true;
                    limpezaQtdWrapper.style.display = 'none';
                    limpezaQtdInput.dataset.brinde = 'false';
                    limpezaQtdInput.dataset.automatico = 'false';
                }
                atualizarPrecoLimpezaLabel();
            }

            aplicarBrindeJogos();
        }

        // ============================================================
        // FUNÇÃO PARA ATUALIZAR A DESCRIÇÃO DOS JOGOS
        // ============================================================
        function obterNomeJogo(imagem) {
            const palavras = (imagem || '')
                .split(/[\\/]/).pop()
                .replace(/\.[^.]+$/, '')
                .split(/[-_\s]+/)
                .filter(function(palavra) { return palavra && palavra.toLowerCase() !== 'logo'; });
            const nomeNormalizado = palavras.join(' ').toLowerCase();
            const nomesOficiais = {
                'bomba patch': 'Bomba Patch',
                'bombapatch': 'Bomba Patch',
                'resident evil code: veronica x': 'Resident Evil CODE: Veronica X',
                'dark souls™ ii': 'DARK SOULS™ II',
                'dark souls™ iii': 'DARK SOULS™ III',
                'grand theft auto i': 'Grand Theft Auto',
                'grand theft auto iii': 'Grand Theft Auto III',
                'grand theft auto iv & episodes from liberty city': 'Grand Theft Auto IV & Episodes From Liberty City',
                'iv mp': 'IV MP',
                'red dead redemption ii': 'Red Dead Redemption II',
                'gta san andreas': 'Grand Theft Auto: San Andreas',
                'grand theft auto san andreas': 'Grand Theft Auto: San Andreas',
                'grand theft auto vice city': 'Grand Theft Auto: Vice City',
                'hollow knight silksong': 'Hollow Knight: Silksong',
                'rise of nations extended edition': 'Rise of Nations: Extended Edition'
            };
            if (nomesOficiais[nomeNormalizado]) return nomesOficiais[nomeNormalizado];

            return palavras.map(function(palavra, indice) {
                const minuscula = palavra.toLowerCase();
                if (indice > 0 && ['at', 'for', 'of', 'the'].includes(minuscula)) return minuscula;
                return minuscula.charAt(0).toUpperCase() + minuscula.slice(1);
            }).join(' ');
        }

        function atualizarDescricaoJogos() {
            if (!jogosDescricaoContainer) return;
            const nivel = jogosNivelAtual || 'nivel1';
            const jogos = obterJogosPorNivel(nivel);
            if (jogos.length === 0) {
                jogosDescricaoContainer.innerHTML = '';
                jogosDescricaoContainer.style.display = 'none';
                return;
            }
            const grid = document.createElement('div');
            grid.className = 'jogos-descricao-grid';
            jogos.forEach(function(jogo) {
                const imagem = jogo.imagem || '';
                const nomeJogo = obterNomeJogo(imagem);
                const item = document.createElement('div');
                item.className = 'jogo-descricao-item';

                const img = document.createElement('img');
                img.src = imagem;
                img.alt = nomeJogo;
                img.title = nomeJogo;
                img.loading = 'lazy';
                item.appendChild(img);
                grid.appendChild(item);
            });
            jogosDescricaoContainer.replaceChildren(grid);
            jogosDescricaoContainer.style.display = (jogosIndicador.textContent === 'Sim') ? 'block' : 'none';
        }

        // ============================================================
        // FUNÇÃO PARA CRIAR O CAMPO DE PACOTE DE JOGOS (COM SETAS MODERNAS)
        // ============================================================
        function criarCampoJogos() {
            const existingContainer = document.getElementById('jogosContainer');
            if (existingContainer) existingContainer.remove();

            jogosContainer = document.createElement('div');
            jogosContainer.id = 'jogosContainer';
            jogosContainer.className = 'pacote-modal__field pacote-modal__field--center';
            jogosContainer.style.marginTop = '16px';

            const label = document.createElement('label');
            label.id = 'jogosLabel';
            label.innerHTML = '<i class="fa-solid fa-gamepad" style="color: var(--color-primary-light);"></i> Pacote de Jogos';
            jogosContainer.appendChild(label);

            // Toggle Sim/Não
            const toggleContainer = document.createElement('div');
            toggleContainer.className = 'pacote-modal__toggle-container';
            toggleContainer.style.display = 'flex';
            toggleContainer.style.alignItems = 'center';
            toggleContainer.style.justifyContent = 'center';
            toggleContainer.style.gap = '16px';
            toggleContainer.style.marginBottom = '8px';

            const btnEsquerdo = document.createElement('button');
            btnEsquerdo.type = 'button';
            btnEsquerdo.className = 'pacote-modal__toggle-btn';
            btnEsquerdo.innerHTML = '<i class="fa-solid fa-chevron-left"></i>';
            btnEsquerdo.style.visibility = 'hidden';
            btnEsquerdo.setAttribute('aria-label', 'Não');
            jogosBtnEsquerdo = btnEsquerdo;

            const indicador = document.createElement('span');
            indicador.className = 'pacote-modal__toggle-indicator';
            indicador.textContent = 'Não';
            jogosIndicador = indicador;

            const btnDireito = document.createElement('button');
            btnDireito.type = 'button';
            btnDireito.className = 'pacote-modal__toggle-btn';
            btnDireito.innerHTML = '<i class="fa-solid fa-chevron-right"></i>';
            btnDireito.style.visibility = 'visible';
            btnDireito.setAttribute('aria-label', 'Sim');
            jogosBtnDireito = btnDireito;

            toggleContainer.appendChild(btnEsquerdo);
            toggleContainer.appendChild(indicador);
            toggleContainer.appendChild(btnDireito);
            jogosContainer.appendChild(toggleContainer);

            // Controle de Nível com setas
            const nivelContainer = document.createElement('div');
            nivelContainer.className = 'pacote-modal__nivel-container';
            nivelContainer.style.display = 'flex';
            nivelContainer.style.alignItems = 'center';
            nivelContainer.style.justifyContent = 'center';
            nivelContainer.style.gap = '16px';
            nivelContainer.style.margin = '8px auto 8px';
            nivelContainer.style.maxWidth = '280px';
            nivelContainer.style.padding = '6px 12px';
            nivelContainer.style.background = 'rgba(255,255,255,0.02)';
            nivelContainer.style.borderRadius = '50px';
            nivelContainer.style.border = '1px solid var(--color-border)';
            nivelContainer.style.transition = 'opacity 0.2s, border-color 0.2s';

            const setaEsq = document.createElement('button');
            setaEsq.type = 'button';
            setaEsq.className = 'pacote-modal__toggle-btn';
            setaEsq.innerHTML = '<i class="fa-solid fa-chevron-left"></i>';
            setaEsq.style.visibility = 'hidden';
            setaEsq.setAttribute('aria-label', 'Nível anterior');
            setaEsq.disabled = true;
            jogosSetaEsq = setaEsq;

            const nivelLabel = document.createElement('span');
            nivelLabel.className = 'pacote-modal__toggle-indicator';
            nivelLabel.textContent = 'Nível 1';
            nivelLabel.style.minWidth = '70px';
            nivelLabel.style.fontWeight = '700';
            nivelLabel.style.color = 'var(--color-text)';
            jogosNivelLabel = nivelLabel;

            const setaDir = document.createElement('button');
            setaDir.type = 'button';
            setaDir.className = 'pacote-modal__toggle-btn';
            setaDir.innerHTML = '<i class="fa-solid fa-chevron-right"></i>';
            setaDir.style.visibility = 'hidden';
            setaDir.setAttribute('aria-label', 'Próximo nível');
            setaDir.disabled = true;
            jogosSetaDir = setaDir;

            nivelContainer.appendChild(setaEsq);
            nivelContainer.appendChild(nivelLabel);
            nivelContainer.appendChild(setaDir);
            jogosContainer.appendChild(nivelContainer);
            jogosNivelContainer = nivelContainer;

            // Campo de quantidade
            const qtdWrapper = document.createElement('div');
            qtdWrapper.className = 'pacote-modal__input-wrapper';
            qtdWrapper.style.maxWidth = '280px';
            qtdWrapper.style.margin = '0 auto';

            const qtdIcon = document.createElement('i');
            qtdIcon.className = 'pacote-modal__input-icon fa-solid fa-computer';
            qtdWrapper.appendChild(qtdIcon);

            const qtdInput = document.createElement('input');
            qtdInput.type = 'number';
            qtdInput.id = 'jogosQuantidade';
            qtdInput.className = 'pacote-modal__input';
            qtdInput.value = '0';
            qtdInput.min = '0';
            qtdInput.max = '0';
            qtdInput.step = '1';
            qtdInput.disabled = true;
            qtdWrapper.appendChild(qtdInput);
            jogosContainer.appendChild(qtdWrapper);
            jogosQtdWrapper = qtdWrapper;
            jogosQtdInput = qtdInput;

            const helpText = document.createElement('small');
            helpText.style.color = 'var(--color-text-muted)';
            helpText.style.fontSize = '0.8rem';
            helpText.style.marginTop = '4px';
            helpText.style.display = 'block';
            helpText.textContent = 'Quantos PCs receberão o pacote de jogos (0 = nenhum)';
            jogosContainer.appendChild(helpText);

            // Container para descrição dos jogos
            const descContainer = document.createElement('div');
            descContainer.id = 'jogosDescricaoContainer';
            descContainer.style.display = 'none';
            descContainer.style.marginTop = '10px';
            descContainer.style.width = '100%';
            descContainer.style.overflowX = 'auto';
            descContainer.style.padding = '8px';
            descContainer.style.background = 'rgba(255,255,255,0.02)';
            descContainer.style.borderRadius = 'var(--radius-sm)';
            descContainer.style.border = '1px solid var(--color-border)';
            jogosContainer.appendChild(descContainer);
            jogosDescricaoContainer = descContainer;

            // Inserir após Limpeza
            const limpezaField = document.getElementById('limpezaContainer');
            if (limpezaField) {
                limpezaField.parentNode.insertBefore(jogosContainer, limpezaField.nextSibling);
            } else {
                const body = document.querySelector('.pacote-modal__body');
                if (body) body.appendChild(jogosContainer);
            }

            // ---------- FUNÇÃO PARA ATUALIZAR ESTADO (habilitar/desabilitar) ----------
            function atualizarEstadoJogos(estado) {
                if (estado === 1) {
                    indicador.textContent = 'Sim';
                    btnEsquerdo.style.visibility = 'visible';
                    btnDireito.style.visibility = 'hidden';
                    setaEsq.disabled = false;
                    setaDir.disabled = false;
                    nivelContainer.style.opacity = '1';
                    nivelContainer.style.borderColor = 'var(--color-border-light)';
                    qtdInput.disabled = false;
                    qtdWrapper.style.display = 'flex';
                    let qtdTotal = parseInt(pacoteQuantidadeModal.value) || 0;
                    qtdInput.max = qtdTotal;
                    if (parseInt(qtdInput.value) === 0 || parseInt(qtdInput.value) > qtdTotal) {
                        qtdInput.value = qtdTotal;
                    }
                    if (jogosNivelBrinde) {
                        qtdInput.dataset.brinde = 'true';
                        qtdInput.dataset.automatico = 'true';
                        qtdInput.value = qtdTotal;
                        qtdInput.max = qtdTotal;
                    } else {
                        qtdInput.dataset.brinde = 'false';
                        qtdInput.dataset.automatico = 'false';
                    }
                    atualizarDescricaoJogos();
                } else {
                    indicador.textContent = 'Não';
                    btnEsquerdo.style.visibility = 'hidden';
                    btnDireito.style.visibility = 'visible';
                    setaEsq.disabled = true;
                    setaDir.disabled = true;
                    nivelContainer.style.opacity = '0.5';
                    nivelContainer.style.borderColor = 'var(--color-border)';
                    qtdInput.disabled = true;
                    qtdInput.value = 0;
                    qtdInput.dataset.brinde = 'false';
                    qtdInput.dataset.automatico = 'false';
                    if (jogosDescricaoContainer) jogosDescricaoContainer.style.display = 'none';
                }
                atualizarPrecoJogosLabel();
            }

            // Armazena a função para uso externo
            jogosAtualizarEstado = atualizarEstadoJogos;

            // Eventos das setas de nível
            setaEsq.addEventListener('click', function() {
                const niveis = ['nivel1', 'nivel2', 'nivel3', 'nivel4', 'nivel5', 'nivel6'];
                const idx = niveis.indexOf(jogosNivelAtual);
                if (idx > 0) {
                    jogosNivelAtual = niveis[idx - 1];
                    atualizarNivelUI();
                    atualizarStatusBrindeJogos();
                }
            });

            setaDir.addEventListener('click', function() {
                const niveis = ['nivel1', 'nivel2', 'nivel3', 'nivel4', 'nivel5', 'nivel6'];
                const idx = niveis.indexOf(jogosNivelAtual);
                if (idx < niveis.length - 1) {
                    jogosNivelAtual = niveis[idx + 1];
                    atualizarNivelUI();
                    atualizarStatusBrindeJogos();
                }
            });

            // Eventos dos botões toggle
            btnDireito.onclick = function() {
                ativarToggleJogos(1, false);
                const event = new Event('change', { bubbles: true });
                qtdInput.dispatchEvent(event);
            };

            btnEsquerdo.onclick = function() {
                ativarToggleJogos(0, false);
                const event = new Event('change', { bubbles: true });
                qtdInput.dispatchEvent(event);
            };

            // Evento de quantidade
            qtdInput.addEventListener('input', function() {
                const qtdTotal = parseInt(pacoteQuantidadeModal.value) || 0;
                let valor = parseInt(this.value) || 0;
                if (valor > qtdTotal) this.value = qtdTotal;
                if (valor < 0) this.value = 0;
                atualizarPrecoJogosLabel();
            });

            qtdInput.addEventListener('change', function() {
                const qtdTotal = parseInt(pacoteQuantidadeModal.value) || 0;
                let valor = parseInt(this.value) || 0;
                if (valor > qtdTotal) this.value = qtdTotal;
                if (valor < 0) this.value = 0;
                atualizarPrecoJogosLabel();
            });

            pacoteQuantidadeModal.addEventListener('change', function() {
                const qtdTotal = parseInt(this.value) || 0;
                qtdInput.max = qtdTotal;
                if (indicador.textContent === 'Sim') {
                    if (parseInt(qtdInput.value) > qtdTotal) qtdInput.value = qtdTotal;
                    if (qtdTotal === 0) {
                        ativarToggleJogos(0, false);
                    } else {
                        qtdInput.disabled = false;
                    }
                }
                atualizarPrecoJogosLabel();
                if (jogosNivelBrinde && indicador.textContent === 'Sim') {
                    jogosQtdInput.value = qtdTotal;
                    jogosQtdInput.max = qtdTotal;
                }
            });

            pacoteQuantidadeModal.addEventListener('input', function() {
                const qtdTotal = parseInt(this.value) || 0;
                qtdInput.max = qtdTotal;
                if (indicador.textContent === 'Sim') {
                    if (parseInt(qtdInput.value) > qtdTotal) qtdInput.value = qtdTotal;
                    if (qtdTotal === 0) {
                        ativarToggleJogos(0, false);
                    } else {
                        qtdInput.disabled = false;
                    }
                }
                atualizarPrecoJogosLabel();
                if (jogosNivelBrinde && indicador.textContent === 'Sim') {
                    jogosQtdInput.value = qtdTotal;
                    jogosQtdInput.max = qtdTotal;
                }
            });

            // Inicializa como "Não" (desabilitado)
            jogosNivelAtual = 'nivel1';
            jogosNivelBrinde = null;
            atualizarEstadoJogos(0);

            setTimeout(function() {
                criarInputComBotoes(qtdInput, 0, parseInt(qtdInput.max) || 0, 1);
            }, 50);
        }

        // ============================================================
        // ATUALIZA LABEL DO PACOTE DE JOGOS
        // ============================================================
        function atualizarPrecoJogosLabel() {
            const label = document.getElementById('jogosLabel');
            if (!label) return;

            const qtd = parseInt(jogosQtdInput.value) || 0;
            const estado = (jogosIndicador.textContent === 'Sim') ? 1 : 0;
            const nivel = jogosNivelAtual || 'nivel1';
            const preco = precosJogos[nivel] || 0;

            const nomeNivel = {
                'nivel1': 'Nível 1', 'nivel2': 'Nível 2', 'nivel3': 'Nível 3',
                'nivel4': 'Nível 4', 'nivel5': 'Nível 5', 'nivel6': 'Nível 6'
            }[nivel];

            const isBrinde = (estado === 1 && qtd > 0 && jogosNivelBrinde && nivel === jogosNivelBrinde);

            let texto = '<i class="fa-solid fa-gamepad" style="color: var(--color-primary-light);"></i> Pacote de Jogos';

            if (isBrinde) {
                texto += ' <span style="color: var(--color-primary-light); font-weight: 700;"><i class="fa-solid fa-gift"></i> Brinde!</span>';
                texto += ' (' + nomeNivel + ' - ' + qtd + ' PC' + (qtd > 1 ? 's' : '') + ' incluso' + (qtd > 1 ? 's' : '') + ')';
            } else if (estado === 1 && qtd > 0) {
                const total = preco * qtd;
                texto += ' (' + nomeNivel + ' – R$ ' + preco.toFixed(2).replace('.', ',') + ' x ' + qtd + ' = R$ ' + total.toFixed(2).replace('.', ',') + ')';
            } else {
                texto += ' (' + nomeNivel + ' – R$ ' + preco.toFixed(2).replace('.', ',') + ' por PC)';
            }
            label.innerHTML = texto;
        }

        // ============================================================
        // FUNÇÃO PARA CRIAR O CAMPO DE LIMPEZA (COM TOGGLE)
        // ============================================================
        function criarCampoLimpeza() {
            const servicoLimpeza = servicosGlobais.find(function(s) { return s.id === 49; });
            if (servicoLimpeza) {
                const precoStr = servicoLimpeza.preco.replace(/[^0-9,]/g, '').replace(',', '.');
                const precoParsed = parseFloat(precoStr);
                if (!isNaN(precoParsed)) {
                    precoLimpeza = precoParsed;
                }
            }

            const existingContainer = document.getElementById('limpezaContainer');
            if (existingContainer) existingContainer.remove();

            limpezaContainer = document.createElement('div');
            limpezaContainer.id = 'limpezaContainer';
            limpezaContainer.className = 'pacote-modal__field pacote-modal__field--center';
            limpezaContainer.style.marginTop = '16px';

            const label = document.createElement('label');
            label.id = 'limpezaLabel';
            label.innerHTML = '<i class="fa-solid fa-broom" style="color: var(--color-primary-light);"></i> Limpeza (R$ ' + precoLimpeza.toFixed(2).replace('.', ',') + ' por PC)';
            limpezaContainer.appendChild(label);

            const toggleContainer = document.createElement('div');
            toggleContainer.className = 'pacote-modal__toggle-container';
            toggleContainer.style.display = 'flex';
            toggleContainer.style.alignItems = 'center';
            toggleContainer.style.justifyContent = 'center';
            toggleContainer.style.gap = '16px';
            toggleContainer.style.marginBottom = '8px';

            const btnEsquerdo = document.createElement('button');
            btnEsquerdo.type = 'button';
            btnEsquerdo.className = 'pacote-modal__toggle-btn';
            btnEsquerdo.innerHTML = '<i class="fa-solid fa-chevron-left"></i>';
            btnEsquerdo.style.visibility = 'hidden';
            btnEsquerdo.setAttribute('aria-label', 'Não');
            limpezaBtnEsquerdo = btnEsquerdo;

            const indicador = document.createElement('span');
            indicador.className = 'pacote-modal__toggle-indicator';
            indicador.textContent = 'Não';
            limpezaIndicador = indicador;

            const btnDireito = document.createElement('button');
            btnDireito.type = 'button';
            btnDireito.className = 'pacote-modal__toggle-btn';
            btnDireito.innerHTML = '<i class="fa-solid fa-chevron-right"></i>';
            btnDireito.style.visibility = 'visible';
            btnDireito.setAttribute('aria-label', 'Sim');
            limpezaBtnDireito = btnDireito;

            toggleContainer.appendChild(btnEsquerdo);
            toggleContainer.appendChild(indicador);
            toggleContainer.appendChild(btnDireito);
            limpezaContainer.appendChild(toggleContainer);

            const qtdWrapper = document.createElement('div');
            qtdWrapper.className = 'pacote-modal__input-wrapper';
            qtdWrapper.style.display = 'none';
            qtdWrapper.style.maxWidth = '280px';
            qtdWrapper.style.margin = '0 auto';

            const qtdIcon = document.createElement('i');
            qtdIcon.className = 'pacote-modal__input-icon fa-solid fa-computer';
            qtdWrapper.appendChild(qtdIcon);

            const qtdInput = document.createElement('input');
            qtdInput.type = 'number';
            qtdInput.id = 'limpezaQuantidade';
            qtdInput.className = 'pacote-modal__input';
            qtdInput.value = '0';
            qtdInput.min = '0';
            qtdInput.max = '0';
            qtdInput.step = '1';
            qtdInput.disabled = true;
            qtdWrapper.appendChild(qtdInput);
            limpezaContainer.appendChild(qtdWrapper);
            limpezaQtdWrapper = qtdWrapper;
            limpezaQtdInput = qtdInput;

            const helpText = document.createElement('small');
            helpText.style.color = 'var(--color-text-muted)';
            helpText.style.fontSize = '0.8rem';
            helpText.style.marginTop = '4px';
            helpText.style.display = 'block';
            helpText.textContent = 'Quantos PCs receberão a limpeza (0 = nenhum)';
            limpezaContainer.appendChild(helpText);

            const quantidadeField = pacoteQuantidadeModal.closest('.pacote-modal__field');
            if (quantidadeField) {
                quantidadeField.parentNode.insertBefore(limpezaContainer, quantidadeField.nextSibling);
            } else {
                const body = document.querySelector('.pacote-modal__body');
                if (body) body.appendChild(limpezaContainer);
            }

            function atualizarEstadoLimpeza(estado) {
                if (estado === 1) {
                    indicador.textContent = 'Sim';
                    btnEsquerdo.style.visibility = 'visible';
                    btnDireito.style.visibility = 'hidden';
                    qtdWrapper.style.display = 'flex';
                    qtdInput.disabled = false;
                    const qtdTotal = parseInt(pacoteQuantidadeModal.value) || 0;
                    qtdInput.max = qtdTotal;
                    if (parseInt(qtdInput.value) === 0 || parseInt(qtdInput.value) > qtdTotal) {
                        qtdInput.value = qtdTotal;
                    }
                } else {
                    indicador.textContent = 'Não';
                    btnEsquerdo.style.visibility = 'hidden';
                    btnDireito.style.visibility = 'visible';
                    qtdWrapper.style.display = 'none';
                    qtdInput.disabled = true;
                    qtdInput.value = 0;
                }
                atualizarPrecoLimpezaLabel();
            }

            btnDireito.addEventListener('click', function() {
                atualizarEstadoLimpeza(1);
                const event = new Event('change', { bubbles: true });
                qtdInput.dispatchEvent(event);
            });

            btnEsquerdo.addEventListener('click', function() {
                atualizarEstadoLimpeza(0);
                const event = new Event('change', { bubbles: true });
                qtdInput.dispatchEvent(event);
            });

            qtdInput.addEventListener('input', function() {
                const qtdTotal = parseInt(pacoteQuantidadeModal.value) || 0;
                let valor = parseInt(this.value) || 0;
                if (valor > qtdTotal) this.value = qtdTotal;
                if (valor < 0) this.value = 0;
                atualizarPrecoLimpezaLabel();
            });

            qtdInput.addEventListener('change', function() {
                const qtdTotal = parseInt(pacoteQuantidadeModal.value) || 0;
                let valor = parseInt(this.value) || 0;
                if (valor > qtdTotal) this.value = qtdTotal;
                if (valor < 0) this.value = 0;
                atualizarPrecoLimpezaLabel();
            });

            pacoteQuantidadeModal.addEventListener('change', function() {
                const qtdTotal = parseInt(this.value) || 0;
                qtdInput.max = qtdTotal;
                if (indicador.textContent === 'Sim') {
                    if (parseInt(qtdInput.value) > qtdTotal) qtdInput.value = qtdTotal;
                    if (qtdTotal === 0) {
                        qtdInput.value = 0;
                        qtdInput.disabled = true;
                        qtdWrapper.style.display = 'none';
                        indicador.textContent = 'Não';
                        btnEsquerdo.style.visibility = 'hidden';
                        btnDireito.style.visibility = 'visible';
                    } else {
                        qtdInput.disabled = false;
                        qtdWrapper.style.display = 'flex';
                    }
                }
                atualizarPrecoLimpezaLabel();
            });

            pacoteQuantidadeModal.addEventListener('input', function() {
                const qtdTotal = parseInt(this.value) || 0;
                qtdInput.max = qtdTotal;
                if (indicador.textContent === 'Sim') {
                    if (parseInt(qtdInput.value) > qtdTotal) qtdInput.value = qtdTotal;
                    if (qtdTotal === 0) {
                        qtdInput.value = 0;
                        qtdInput.disabled = true;
                        qtdWrapper.style.display = 'none';
                        indicador.textContent = 'Não';
                        btnEsquerdo.style.visibility = 'hidden';
                        btnDireito.style.visibility = 'visible';
                    } else {
                        qtdInput.disabled = false;
                        qtdWrapper.style.display = 'flex';
                    }
                }
                atualizarPrecoLimpezaLabel();
            });

            atualizarEstadoLimpeza(0);
            setTimeout(function() {
                criarInputComBotoes(qtdInput, 0, parseInt(qtdInput.max) || 0, 1);
            }, 50);
        }

        // ============================================================
        // ATUALIZA LABEL DA LIMPEZA (COM INDICAÇÃO DE BRINDE)
        // ============================================================
        function atualizarPrecoLimpezaLabel() {
            const label = document.getElementById('limpezaLabel');
            if (!label) return;
            const qtd = parseInt(limpezaQtdInput.value) || 0;
            const estado = (limpezaIndicador.textContent === 'Sim') ? 1 : 0;
            const isBrinde = (limpezaQtdInput.dataset.brinde === 'true');

            let texto = '<i class="fa-solid fa-broom" style="color: var(--color-primary-light);"></i> Limpeza';

            if (isBrinde && estado === 1 && qtd > 0) {
                texto += ' <span style="color: var(--color-primary-light); font-weight: 700;"><i class="fa-solid fa-gift"></i> Brinde!</span>';
                texto += ' (' + qtd + ' PC' + (qtd > 1 ? 's' : '') + ' incluído' + (qtd > 1 ? 's' : '') + ')';
            } else if (estado === 1 && qtd > 0) {
                const total = precoLimpeza * qtd;
                texto += ' (R$ ' + precoLimpeza.toFixed(2).replace('.', ',') + ' x ' + qtd + ' = R$ ' + total.toFixed(2).replace('.', ',') + ')';
            } else {
                texto += ' (R$ ' + precoLimpeza.toFixed(2).replace('.', ',') + ' por PC)';
            }
            label.innerHTML = texto;
        }

        // ============================================================
        // FUNÇÃO PARA CRIAR O CAMPO DE IMPRESSORA (COM TOGGLE)
        // ============================================================
        function criarCampoImpressora() {
            const existingContainer = document.getElementById('impressoraContainer');
            if (existingContainer) existingContainer.remove();

            impressoraContainer = document.createElement('div');
            impressoraContainer.id = 'impressoraContainer';
            impressoraContainer.className = 'pacote-modal__field pacote-modal__field--center';
            impressoraContainer.style.marginTop = '16px';

            const label = document.createElement('label');
            label.id = 'impressoraLabel';
            label.innerHTML = '<i class="fa-solid fa-print" style="color: var(--color-primary-light);"></i> Instalação de Impressora (R$ ' + precoImpressora.toFixed(2).replace('.', ',') + ' por PC)';
            impressoraContainer.appendChild(label);

            const toggleContainer = document.createElement('div');
            toggleContainer.className = 'pacote-modal__toggle-container';
            toggleContainer.style.display = 'flex';
            toggleContainer.style.alignItems = 'center';
            toggleContainer.style.justifyContent = 'center';
            toggleContainer.style.gap = '16px';
            toggleContainer.style.marginBottom = '8px';

            const btnEsquerdo = document.createElement('button');
            btnEsquerdo.type = 'button';
            btnEsquerdo.className = 'pacote-modal__toggle-btn';
            btnEsquerdo.innerHTML = '<i class="fa-solid fa-chevron-left"></i>';
            btnEsquerdo.style.visibility = 'hidden';
            btnEsquerdo.setAttribute('aria-label', 'Não');
            impressoraBtnEsquerdo = btnEsquerdo;

            const indicador = document.createElement('span');
            indicador.className = 'pacote-modal__toggle-indicator';
            indicador.textContent = 'Não';
            impressoraIndicador = indicador;

            const btnDireito = document.createElement('button');
            btnDireito.type = 'button';
            btnDireito.className = 'pacote-modal__toggle-btn';
            btnDireito.innerHTML = '<i class="fa-solid fa-chevron-right"></i>';
            btnDireito.style.visibility = 'visible';
            btnDireito.setAttribute('aria-label', 'Sim');
            impressoraBtnDireito = btnDireito;

            toggleContainer.appendChild(btnEsquerdo);
            toggleContainer.appendChild(indicador);
            toggleContainer.appendChild(btnDireito);
            impressoraContainer.appendChild(toggleContainer);

            const qtdWrapper = document.createElement('div');
            qtdWrapper.className = 'pacote-modal__input-wrapper';
            qtdWrapper.style.display = 'none';
            qtdWrapper.style.maxWidth = '280px';
            qtdWrapper.style.margin = '0 auto';

            const qtdIcon = document.createElement('i');
            qtdIcon.className = 'pacote-modal__input-icon fa-solid fa-computer';
            qtdWrapper.appendChild(qtdIcon);

            const qtdInput = document.createElement('input');
            qtdInput.type = 'number';
            qtdInput.id = 'impressoraQuantidade';
            qtdInput.className = 'pacote-modal__input';
            qtdInput.value = '0';
            qtdInput.min = '0';
            qtdInput.max = '0';
            qtdInput.step = '1';
            qtdInput.disabled = true;
            qtdWrapper.appendChild(qtdInput);
            impressoraContainer.appendChild(qtdWrapper);
            impressoraQtdWrapper = qtdWrapper;
            impressoraQtdInput = qtdInput;

            const helpText = document.createElement('small');
            helpText.style.color = 'var(--color-text-muted)';
            helpText.style.fontSize = '0.8rem';
            helpText.style.marginTop = '4px';
            helpText.style.display = 'block';
            helpText.textContent = 'Quantos PCs receberão a instalação da impressora (0 = nenhum)';
            impressoraContainer.appendChild(helpText);

            const officeField = document.getElementById('officeContainer');
            if (officeField) {
                officeField.parentNode.insertBefore(impressoraContainer, officeField.nextSibling);
            } else {
                const limpezaField = document.getElementById('limpezaContainer');
                if (limpezaField) {
                    limpezaField.parentNode.insertBefore(impressoraContainer, limpezaField.nextSibling);
                } else {
                    const body = document.querySelector('.pacote-modal__body');
                    if (body) body.appendChild(impressoraContainer);
                }
            }

            function atualizarEstadoImpressora(estado) {
                if (estado === 1) {
                    indicador.textContent = 'Sim';
                    btnEsquerdo.style.visibility = 'visible';
                    btnDireito.style.visibility = 'hidden';
                    qtdWrapper.style.display = 'flex';
                    qtdInput.disabled = false;
                    const qtdTotal = parseInt(pacoteQuantidadeModal.value) || 0;
                    qtdInput.max = qtdTotal;
                    if (parseInt(qtdInput.value) === 0 || parseInt(qtdInput.value) > qtdTotal) {
                        qtdInput.value = qtdTotal;
                    }
                } else {
                    indicador.textContent = 'Não';
                    btnEsquerdo.style.visibility = 'hidden';
                    btnDireito.style.visibility = 'visible';
                    qtdWrapper.style.display = 'none';
                    qtdInput.disabled = true;
                    qtdInput.value = 0;
                }
                atualizarPrecoImpressoraLabel();
            }

            btnDireito.addEventListener('click', function() {
                atualizarEstadoImpressora(1);
                const event = new Event('change', { bubbles: true });
                qtdInput.dispatchEvent(event);
            });

            btnEsquerdo.addEventListener('click', function() {
                atualizarEstadoImpressora(0);
                const event = new Event('change', { bubbles: true });
                qtdInput.dispatchEvent(event);
            });

            qtdInput.addEventListener('input', function() {
                const qtdTotal = parseInt(pacoteQuantidadeModal.value) || 0;
                let valor = parseInt(this.value) || 0;
                if (valor > qtdTotal) this.value = qtdTotal;
                if (valor < 0) this.value = 0;
                atualizarPrecoImpressoraLabel();
            });

            qtdInput.addEventListener('change', function() {
                const qtdTotal = parseInt(pacoteQuantidadeModal.value) || 0;
                let valor = parseInt(this.value) || 0;
                if (valor > qtdTotal) this.value = qtdTotal;
                if (valor < 0) this.value = 0;
                atualizarPrecoImpressoraLabel();
            });

            pacoteQuantidadeModal.addEventListener('change', function() {
                const qtdTotal = parseInt(this.value) || 0;
                qtdInput.max = qtdTotal;
                if (indicador.textContent === 'Sim') {
                    if (parseInt(qtdInput.value) > qtdTotal) qtdInput.value = qtdTotal;
                    if (qtdTotal === 0) {
                        qtdInput.value = 0;
                        qtdInput.disabled = true;
                        qtdWrapper.style.display = 'none';
                        indicador.textContent = 'Não';
                        btnEsquerdo.style.visibility = 'hidden';
                        btnDireito.style.visibility = 'visible';
                    } else {
                        qtdInput.disabled = false;
                        qtdWrapper.style.display = 'flex';
                    }
                }
                atualizarPrecoImpressoraLabel();
            });

            pacoteQuantidadeModal.addEventListener('input', function() {
                const qtdTotal = parseInt(this.value) || 0;
                qtdInput.max = qtdTotal;
                if (indicador.textContent === 'Sim') {
                    if (parseInt(qtdInput.value) > qtdTotal) qtdInput.value = qtdTotal;
                    if (qtdTotal === 0) {
                        qtdInput.value = 0;
                        qtdInput.disabled = true;
                        qtdWrapper.style.display = 'none';
                        indicador.textContent = 'Não';
                        btnEsquerdo.style.visibility = 'hidden';
                        btnDireito.style.visibility = 'visible';
                    } else {
                        qtdInput.disabled = false;
                        qtdWrapper.style.display = 'flex';
                    }
                }
                atualizarPrecoImpressoraLabel();
            });

            atualizarEstadoImpressora(0);
            setTimeout(function() {
                criarInputComBotoes(qtdInput, 0, parseInt(qtdInput.max) || 0, 1);
            }, 50);
        }

        // ============================================================
        // ATUALIZA LABEL DA IMPRESSORA (COM INDICAÇÃO DE BRINDE)
        // ============================================================
        function atualizarPrecoImpressoraLabel() {
            const label = document.getElementById('impressoraLabel');
            if (!label) return;
            const qtd = parseInt(impressoraQtdInput.value) || 0;
            const estado = (impressoraIndicador.textContent === 'Sim') ? 1 : 0;
            const isBrinde = (impressoraQtdInput.dataset.brinde === 'true');

            let texto = '<i class="fa-solid fa-print" style="color: var(--color-primary-light);"></i> Instalação de Impressora';

            if (isBrinde && estado === 1 && qtd > 0) {
                texto += ' <span style="color: var(--color-primary-light); font-weight: 700;"><i class="fa-solid fa-gift"></i> Brinde!</span>';
                texto += ' (' + qtd + ' PC' + (qtd > 1 ? 's' : '') + ' incluído' + (qtd > 1 ? 's' : '') + ')';
            } else if (estado === 1 && qtd > 0) {
                const total = precoImpressora * qtd;
                texto += ' (R$ ' + precoImpressora.toFixed(2).replace('.', ',') + ' x ' + qtd + ' = R$ ' + total.toFixed(2).replace('.', ',') + ')';
            } else {
                texto += ' (R$ ' + precoImpressora.toFixed(2).replace('.', ',') + ' por PC)';
            }
            label.innerHTML = texto;
        }

        // ============================================================
        // FUNÇÃO PARA CRIAR O CAMPO DE ANTIVÍRUS (COM ORDEM: GRATUITOS PRIMEIRO)
        // ============================================================
        function criarCampoAntivirus() {
            const existingContainer = document.getElementById('antivirusContainer');
            if (existingContainer) existingContainer.remove();

            antivirusContainer = document.createElement('div');
            antivirusContainer.id = 'antivirusContainer';
            antivirusContainer.className = 'pacote-modal__field';
            antivirusContainer.style.marginTop = '16px';

            antivirusLabelPreco = document.createElement('label');
            antivirusLabelPreco.innerHTML = '<i class="fa-solid fa-shield-halved" style="color: var(--color-primary-light);"></i> Antivírus (R$ 0,00 por PC)';
            antivirusContainer.appendChild(antivirusLabelPreco);

            const selectWrapper = document.createElement('div');
            selectWrapper.className = 'pacote-modal__select-wrapper';
            selectWrapper.style.marginBottom = '8px';

            const selectIcon = document.createElement('i');
            selectIcon.className = 'pacote-modal__select-icon fa-solid fa-shield-halved';
            selectWrapper.appendChild(selectIcon);

            antivirusSelect = document.createElement('select');
            antivirusSelect.className = 'pacote-modal__select';
            antivirusSelect.id = 'antivirusSelect';

            const opcoes = [
                { value: 'gratuito', label: 'Antivírus Gratuito' },
                { value: '360-total-security', label: '360 Total Security Free' },
                { value: 'avg-free', label: 'AVG Antivirus Free' },
                { value: 'avast-free', label: 'Avast Free Antivirus' },
                { value: 'avira-free', label: 'Avira Free Security' },
                { value: 'kaspersky-standard', label: 'Kaspersky Standard – R$ 99,90' },
                { value: 'kaspersky-plus', label: 'Kaspersky Plus – R$ 119,00' },
                { value: 'kaspersky-premium', label: 'Kaspersky Premium – R$ 199,90' },
                { value: 'outro', label: 'Outro (especificar)' }
            ];

            opcoes.forEach(function(op) {
                const option = document.createElement('option');
                option.value = op.value;
                option.textContent = op.label;
                antivirusSelect.appendChild(option);
            });

            selectWrapper.appendChild(antivirusSelect);
            antivirusContainer.appendChild(selectWrapper);

            antivirusOutroInput = document.createElement('input');
            antivirusOutroInput.type = 'text';
            antivirusOutroInput.id = 'antivirusOutro';
            antivirusOutroInput.className = 'pacote-modal__input';
            antivirusOutroInput.placeholder = 'Digite o nome do antivírus';
            antivirusOutroInput.style.display = 'none';
            antivirusOutroInput.style.marginTop = '4px';
            antivirusContainer.appendChild(antivirusOutroInput);

            const qtdWrapper = document.createElement('div');
            qtdWrapper.className = 'pacote-modal__input-wrapper';
            const qtdIcon = document.createElement('i');
            qtdIcon.className = 'pacote-modal__input-icon fa-solid fa-computer';
            qtdWrapper.appendChild(qtdIcon);

            antivirusQtdInput = document.createElement('input');
            antivirusQtdInput.type = 'number';
            antivirusQtdInput.id = 'antivirusQuantidade';
            antivirusQtdInput.className = 'pacote-modal__input';
            antivirusQtdInput.value = '1';
            antivirusQtdInput.min = '0';
            antivirusQtdInput.max = '0';
            antivirusQtdInput.step = '1';
            qtdWrapper.appendChild(antivirusQtdInput);
            antivirusContainer.appendChild(qtdWrapper);

            const helpText = document.createElement('small');
            helpText.style.color = 'var(--color-text-muted)';
            helpText.style.fontSize = '0.8rem';
            helpText.style.marginTop = '4px';
            helpText.style.display = 'block';
            helpText.textContent = 'Quantos PCs receberão o antivírus (0 = nenhum)';
            antivirusContainer.appendChild(helpText);

            const jogosField = document.getElementById('jogosContainer');
            if (jogosField) {
                jogosField.parentNode.insertBefore(antivirusContainer, jogosField.nextSibling);
            } else {
                const limpezaField = document.getElementById('limpezaContainer');
                if (limpezaField) {
                    limpezaField.parentNode.insertBefore(antivirusContainer, limpezaField.nextSibling);
                } else {
                    const body = document.querySelector('.pacote-modal__body');
                    if (body) body.appendChild(antivirusContainer);
                }
            }

            antivirusSelect.addEventListener('change', function() {
                if (this.value === 'outro') {
                    antivirusOutroInput.style.display = 'block';
                } else {
                    antivirusOutroInput.style.display = 'none';
                }
                if (antivirusQtdInput) {
                    antivirusQtdInput.dataset.automatico = 'false';
                    antivirusQtdInput.dataset.brinde = 'false';
                }
                atualizarPrecoAntivirusLabel();
                atualizarLimiteAntivirus();
            });

            antivirusQtdInput.addEventListener('input', function() {
                const qtdTotal = parseInt(pacoteQuantidadeModal.value) || 0;
                let valor = parseInt(this.value) || 0;
                if (valor > qtdTotal) this.value = qtdTotal;
                if (valor < 0) this.value = 0;
                this.dataset.automatico = 'false';
                this.dataset.brinde = 'false';
                atualizarPrecoAntivirusLabel();
            });

            antivirusQtdInput.addEventListener('change', function() {
                const qtdTotal = parseInt(pacoteQuantidadeModal.value) || 0;
                let valor = parseInt(this.value) || 0;
                if (valor > qtdTotal) this.value = qtdTotal;
                if (valor < 0) this.value = 0;
                this.dataset.automatico = 'false';
                this.dataset.brinde = 'false';
                atualizarPrecoAntivirusLabel();
            });

            pacoteQuantidadeModal.addEventListener('change', function() {
                const qtdTotal = parseInt(this.value) || 0;
                if (antivirusQtdInput && antivirusQtdInput.dataset.automatico === 'true') {
                    antivirusQtdInput.value = qtdTotal;
                    antivirusQtdInput.max = qtdTotal;
                    if (qtdTotal === 0) {
                        antivirusQtdInput.disabled = true;
                        antivirusQtdInput.value = 0;
                    } else {
                        antivirusQtdInput.disabled = false;
                    }
                    atualizarPrecoAntivirusLabel();
                } else {
                    atualizarLimiteAntivirus();
                    atualizarPrecoAntivirusLabel();
                }
            });

            pacoteQuantidadeModal.addEventListener('input', function() {
                const qtdTotal = parseInt(this.value) || 0;
                if (antivirusQtdInput && antivirusQtdInput.dataset.automatico === 'true') {
                    antivirusQtdInput.value = qtdTotal;
                    antivirusQtdInput.max = qtdTotal;
                    if (qtdTotal === 0) {
                        antivirusQtdInput.disabled = true;
                        antivirusQtdInput.value = 0;
                    } else {
                        antivirusQtdInput.disabled = false;
                    }
                    atualizarPrecoAntivirusLabel();
                } else {
                    atualizarLimiteAntivirus();
                    atualizarPrecoAntivirusLabel();
                }
            });

            antivirusOutroInput.addEventListener('input', function() {});

            antivirusSelect.value = 'gratuito';
            antivirusQtdInput.value = 1;
            antivirusQtdInput.dataset.automatico = 'false';
            antivirusQtdInput.dataset.brinde = 'false';
            atualizarPrecoAntivirusLabel();
            atualizarLimiteAntivirus();

            setTimeout(function() {
                criarInputComBotoes(antivirusQtdInput, 0, parseInt(antivirusQtdInput.max) || 0, 1);
            }, 50);
        }

        function atualizarLimiteAntivirus() {
            if (!antivirusQtdInput) return;
            const qtdTotal = parseInt(pacoteQuantidadeModal.value) || 0;
            antivirusQtdInput.max = qtdTotal;
            const valorAtual = parseInt(antivirusQtdInput.value) || 0;
            if (valorAtual > qtdTotal) antivirusQtdInput.value = qtdTotal;
            if (qtdTotal === 0) {
                antivirusQtdInput.value = 0;
                antivirusQtdInput.disabled = true;
            } else {
                antivirusQtdInput.disabled = false;
            }
        }

        function atualizarPrecoAntivirusLabel() {
            if (!antivirusSelect || !antivirusLabelPreco) return;
            const selected = antivirusSelect.value;
            const preco = precosAntivirus[selected] || 0;
            precoAntivirus = preco;

            const qtd = parseInt(antivirusQtdInput.value) || 0;
            const isBrinde = (antivirusQtdInput.dataset.brinde === 'true');
            const isAutomatico = (antivirusQtdInput.dataset.automatico === 'true');

            const nomeExibicao = {
                'gratuito': 'Antivírus Gratuito',
                '360-total-security': '360 Total Security Free',
                'avg-free': 'AVG Antivirus Free',
                'avast-free': 'Avast Free Antivirus',
                'avira-free': 'Avira Free Security',
                'kaspersky-standard': 'Kaspersky Standard',
                'kaspersky-plus': 'Kaspersky Plus',
                'kaspersky-premium': 'Kaspersky Premium'
            };

            let exibirBrinde = false;
            if (isBrinde && isAutomatico && (selected === 'kaspersky-premium' || selected === 'gratuito')) {
                exibirBrinde = true;
            }

            let labelText = '<i class="fa-solid fa-shield-halved" style="color: var(--color-primary-light);"></i> Antivírus';
            if (exibirBrinde) {
                labelText += ' <span style="color: var(--color-primary-light); font-weight: 700;"><i class="fa-solid fa-gift"></i> Brinde!</span>';
                if (qtd > 0) {
                    labelText += ' (' + (selected === 'kaspersky-premium' ? 'Kaspersky Premium' : 'Antivírus Gratuito') + ' para ' + qtd + ' PC' + (qtd > 1 ? 's' : '') + ')';
                }
            } else if (qtd > 0) {
                const nome = nomeExibicao[selected] || 'Antivírus';
                const total = preco * qtd;
                if (preco === 0) {
                    labelText += ' (' + nome + ' - Gratuito)';
                } else {
                    labelText += ' (' + nome + ' – R$ ' + preco.toFixed(2).replace('.', ',') + ' x ' + qtd + ' = R$ ' + total.toFixed(2).replace('.', ',') + ')';
                }
            } else {
                const nome = nomeExibicao[selected] || 'Antivírus';
                if (preco === 0) {
                    labelText += ' (' + nome + ' - Gratuito)';
                } else {
                    labelText += ' (' + nome + ' – R$ ' + preco.toFixed(2).replace('.', ',') + ' por PC)';
                }
            }
            antivirusLabelPreco.innerHTML = labelText;
        }

        // ============================================================
        // FUNÇÃO PARA CRIAR O CAMPO DE OFFICE (COM NOVAS OPÇÕES GRATUITAS)
        // ============================================================
        function criarCampoOffice() {
            const existingContainer = document.getElementById('officeContainer');
            if (existingContainer) existingContainer.remove();

            officeContainer = document.createElement('div');
            officeContainer.id = 'officeContainer';
            officeContainer.className = 'pacote-modal__field';
            officeContainer.style.marginTop = '16px';

            officeLabelPreco = document.createElement('label');
            officeLabelPreco.innerHTML = '<i class="fa-solid fa-file-word" style="color: var(--color-primary-light);"></i> Pacote Office (R$ ' + precoOffice.toFixed(2).replace('.', ',') + ' por PC)';
            officeContainer.appendChild(officeLabelPreco);

            const selectWrapper = document.createElement('div');
            selectWrapper.className = 'pacote-modal__select-wrapper';
            selectWrapper.style.marginBottom = '8px';

            const selectIcon = document.createElement('i');
            selectIcon.className = 'pacote-modal__select-icon fa-solid fa-file-word';
            selectWrapper.appendChild(selectIcon);

            officeSelect = document.createElement('select');
            officeSelect.className = 'pacote-modal__select';
            officeSelect.id = 'officeSelect';

            const opcoesOffice = [
                { value: 'gratuito', label: 'Pacote Office Gratuito' },
                { value: 'libreoffice', label: 'LibreOffice (Gratuito)' },
                { value: 'wps', label: 'WPS Office (Gratuito)' },
                { value: 'onlyoffice', label: 'OnlyOffice (Gratuito)' },
                { value: 'craft-office', label: 'WordCraft, GridCraft e DeckCraft (Gratuito)' },
                { value: 'office', label: 'Pacote Office com Licença – R$ 139,90' }
            ];

            opcoesOffice.forEach(function(op) {
                const option = document.createElement('option');
                option.value = op.value;
                option.textContent = op.label;
                officeSelect.appendChild(option);
            });

            selectWrapper.appendChild(officeSelect);
            officeContainer.appendChild(selectWrapper);

            const qtdWrapper = document.createElement('div');
            qtdWrapper.className = 'pacote-modal__input-wrapper';
            const qtdIcon = document.createElement('i');
            qtdIcon.className = 'pacote-modal__input-icon fa-solid fa-computer';
            qtdWrapper.appendChild(qtdIcon);

            officeQtdInput = document.createElement('input');
            officeQtdInput.type = 'number';
            officeQtdInput.id = 'officeQuantidade';
            officeQtdInput.className = 'pacote-modal__input';
            officeQtdInput.value = '1';
            officeQtdInput.min = '0';
            officeQtdInput.max = '0';
            officeQtdInput.step = '1';
            qtdWrapper.appendChild(officeQtdInput);
            officeContainer.appendChild(qtdWrapper);

            const helpText = document.createElement('small');
            helpText.style.color = 'var(--color-text-muted)';
            helpText.style.fontSize = '0.8rem';
            helpText.style.marginTop = '4px';
            helpText.style.display = 'block';
            helpText.textContent = 'Quantos PCs receberão o Pacote Office (0 = nenhum)';
            officeContainer.appendChild(helpText);

            const antivirusField = document.getElementById('antivirusContainer');
            if (antivirusField) {
                antivirusField.parentNode.insertBefore(officeContainer, antivirusField.nextSibling);
            } else {
                const body = document.querySelector('.pacote-modal__body');
                if (body) body.appendChild(officeContainer);
            }

            officeSelect.addEventListener('change', function() {
                if (officeQtdInput) {
                    officeQtdInput.dataset.automatico = 'false';
                    officeQtdInput.dataset.brinde = 'false';
                }
                atualizarPrecoOfficeLabel();
                atualizarLimiteOffice();
            });

            officeQtdInput.addEventListener('input', function() {
                const qtdTotal = parseInt(pacoteQuantidadeModal.value) || 0;
                let valor = parseInt(this.value) || 0;
                if (valor > qtdTotal) this.value = qtdTotal;
                if (valor < 0) this.value = 0;
                this.dataset.automatico = 'false';
                this.dataset.brinde = 'false';
                atualizarPrecoOfficeLabel();
            });

            officeQtdInput.addEventListener('change', function() {
                const qtdTotal = parseInt(pacoteQuantidadeModal.value) || 0;
                let valor = parseInt(this.value) || 0;
                if (valor > qtdTotal) this.value = qtdTotal;
                if (valor < 0) this.value = 0;
                this.dataset.automatico = 'false';
                this.dataset.brinde = 'false';
                atualizarPrecoOfficeLabel();
            });

            pacoteQuantidadeModal.addEventListener('change', function() {
                const qtdTotal = parseInt(this.value) || 0;
                if (officeQtdInput && officeQtdInput.dataset.automatico === 'true') {
                    officeQtdInput.value = qtdTotal;
                    officeQtdInput.max = qtdTotal;
                    if (qtdTotal === 0) {
                        officeQtdInput.disabled = true;
                        officeQtdInput.value = 0;
                    } else {
                        officeQtdInput.disabled = false;
                    }
                    atualizarPrecoOfficeLabel();
                } else {
                    atualizarLimiteOffice();
                    atualizarPrecoOfficeLabel();
                }
                if (antivirusQtdInput && antivirusQtdInput.dataset.automatico === 'true') {
                    antivirusQtdInput.value = qtdTotal;
                    antivirusQtdInput.max = qtdTotal;
                    if (qtdTotal === 0) {
                        antivirusQtdInput.disabled = true;
                        antivirusQtdInput.value = 0;
                    } else {
                        antivirusQtdInput.disabled = false;
                    }
                    atualizarPrecoAntivirusLabel();
                }
            });

            pacoteQuantidadeModal.addEventListener('input', function() {
                const qtdTotal = parseInt(this.value) || 0;
                if (officeQtdInput && officeQtdInput.dataset.automatico === 'true') {
                    officeQtdInput.value = qtdTotal;
                    officeQtdInput.max = qtdTotal;
                    if (qtdTotal === 0) {
                        officeQtdInput.disabled = true;
                        officeQtdInput.value = 0;
                    } else {
                        officeQtdInput.disabled = false;
                    }
                    atualizarPrecoOfficeLabel();
                } else {
                    atualizarLimiteOffice();
                    atualizarPrecoOfficeLabel();
                }
                if (antivirusQtdInput && antivirusQtdInput.dataset.automatico === 'true') {
                    antivirusQtdInput.value = qtdTotal;
                    antivirusQtdInput.max = qtdTotal;
                    if (qtdTotal === 0) {
                        antivirusQtdInput.disabled = true;
                        antivirusQtdInput.value = 0;
                    } else {
                        antivirusQtdInput.disabled = false;
                    }
                    atualizarPrecoAntivirusLabel();
                }
            });

            officeSelect.value = 'gratuito';
            officeQtdInput.value = 1;
            officeQtdInput.dataset.automatico = 'false';
            officeQtdInput.dataset.brinde = 'false';
            atualizarPrecoOfficeLabel();
            atualizarLimiteOffice();

            setTimeout(function() {
                criarInputComBotoes(officeQtdInput, 0, parseInt(officeQtdInput.max) || 0, 1);
            }, 50);
        }

        function atualizarLimiteOffice() {
            if (!officeQtdInput) return;
            const qtdTotal = parseInt(pacoteQuantidadeModal.value) || 0;
            officeQtdInput.max = qtdTotal;
            const valorAtual = parseInt(officeQtdInput.value) || 0;
            if (valorAtual > qtdTotal) officeQtdInput.value = qtdTotal;
            if (qtdTotal === 0) {
                officeQtdInput.value = 0;
                officeQtdInput.disabled = true;
            } else {
                officeQtdInput.disabled = false;
            }
        }

        function atualizarPrecoOfficeLabel() {
            if (!officeSelect || !officeLabelPreco) return;
            const selected = officeSelect.value;
            const preco = precosOffice[selected] || 0;
            precoOffice = preco;

            const qtd = parseInt(officeQtdInput.value) || 0;
            const isBrinde = (officeQtdInput.dataset.brinde === 'true');
            const isAutomatico = (officeQtdInput.dataset.automatico === 'true');

            const nomesOffice = {
                'gratuito': 'Pacote Office Gratuito',
                'libreoffice': 'LibreOffice (Gratuito)',
                'wps': 'WPS Office (Gratuito)',
                'onlyoffice': 'OnlyOffice (Gratuito)',
                'craft-office': 'WordCraft, GridCraft e DeckCraft (Gratuito)',
                'office': 'Pacote Office com Licença'
            };

            let exibirBrinde = false;
            if (isBrinde && isAutomatico && selected === 'office') {
                exibirBrinde = true;
            }

            let labelText = '<i class="fa-solid fa-file-word" style="color: var(--color-primary-light);"></i> Pacote Office';
            if (exibirBrinde) {
                labelText += ' <span style="color: var(--color-primary-light); font-weight: 700;"><i class="fa-solid fa-gift"></i> Brinde!</span>';
                if (qtd > 0) {
                    labelText += ' (Pacote Office com Licença para ' + qtd + ' PC' + (qtd > 1 ? 's' : '') + ')';
                }
            } else if (qtd > 0) {
                const nome = nomesOffice[selected] || 'Pacote Office';
                const total = preco * qtd;
                if (preco === 0) {
                    labelText += ' (' + nome + ')';
                } else {
                    labelText += ' (' + nome + ' – R$ ' + preco.toFixed(2).replace('.', ',') + ' x ' + qtd + ' = R$ ' + total.toFixed(2).replace('.', ',') + ')';
                }
            } else {
                const nome = nomesOffice[selected] || 'Pacote Office';
                if (preco === 0) {
                    labelText += ' (' + nome + ')';
                } else {
                    labelText += ' (R$ ' + preco.toFixed(2).replace('.', ',') + ' por PC)';
                }
            }
            officeLabelPreco.innerHTML = labelText;
        }

        // ============================================================
        // FUNÇÃO PARA OBTER O SERVIÇO BASE
        // ============================================================
        function obterServicoBase(tipo, so) {
            let categoriaBase = tipo;
            if (tipo === 'enterprise') categoriaBase = 'premium';

            const servicosCategoria = servicosGlobais.filter(function(s) {
                if (categoriaBase === 'go') {
                    return s.categoria === 'formatacao' && s.sistema === 'biglinux';
                } else if (categoriaBase === 'standard') {
                    return s.categoria === 'formatacao' && s.sistema !== 'biglinux';
                } else {
                    return s.categoria === categoriaBase;
                }
            });

            const servicosSO = servicosCategoria.filter(function(s) {
                return s.sistema === so;
            });

            if (servicosSO.length === 0) {
                return { servico: servicosCategoria[0] || null, descricaoBase: 'Nenhum serviço encontrado' };
            }

            let servicoSelecionado = null;
            let descricaoBase = '';

            const maisEscolhido = servicosSO.filter(function(s) {
                return s.badge === '⭐ Mais escolhido';
            });
            if (maisEscolhido.length > 0) {
                servicoSelecionado = maisEscolhido[0];
                descricaoBase = 'Formatação ' + nomeTipoExibicao[tipo] + ' (mais escolhido)';
            } else {
                const plus = servicosSO.filter(function(s) {
                    return s.titulo.toLowerCase().includes('plus');
                });
                if (plus.length > 0) {
                    servicoSelecionado = plus[0];
                    descricaoBase = 'Formatação ' + nomeTipoExibicao[tipo] + ' (Plus)';
                } else {
                    servicoSelecionado = servicosSO[0];
                    descricaoBase = 'Formatação ' + nomeTipoExibicao[tipo];
                }
            }

            return {
                servico: servicoSelecionado,
                descricaoBase: descricaoBase
            };
        }

        // ============================================================
        // CONFIGURA BOTÕES DE PAGAMENTO DO GERADOR (COM BTC E ETH)
        // ============================================================
        function configurarPagamentoGerador() {
            const toggleContainer = document.querySelector('.pacote-modal__payment .payment-toggle');
            if (!toggleContainer) return;

            toggleContainer.innerHTML = '';

            const cashBtn = document.createElement('button');
            cashBtn.className = 'payment-btn payment-btn--active';
            cashBtn.dataset.payment = 'cash';
            cashBtn.innerHTML = 'À Vista';
            toggleContainer.appendChild(cashBtn);

            const installmentBtn = document.createElement('button');
            installmentBtn.className = 'payment-btn';
            installmentBtn.dataset.payment = 'installment';
            installmentBtn.innerHTML = 'Parcelado';
            toggleContainer.appendChild(installmentBtn);

            const bitcoinBtn = document.createElement('button');
            bitcoinBtn.className = 'payment-btn';
            bitcoinBtn.dataset.payment = 'bitcoin';
            bitcoinBtn.innerHTML = '<i class="fa-brands fa-bitcoin"></i> BTC';
            toggleContainer.appendChild(bitcoinBtn);

            const ethereumBtn = document.createElement('button');
            ethereumBtn.className = 'payment-btn';
            ethereumBtn.dataset.payment = 'ethereum';
            ethereumBtn.innerHTML = '<i class="fa-brands fa-ethereum"></i> ETH';
            toggleContainer.appendChild(ethereumBtn);

            const allPaymentBtns = toggleContainer.querySelectorAll('.payment-btn');
            const installmentOptions = document.getElementById('pacoteInstallmentOptions');

            allPaymentBtns.forEach(function(btn) {
                btn.addEventListener('click', function() {
                    allPaymentBtns.forEach(function(b) { b.classList.remove('payment-btn--active'); });
                    this.classList.add('payment-btn--active');

                    const paymentMethod = this.dataset.payment;
                    if (paymentMethod === 'installment') {
                        if (installmentOptions) installmentOptions.style.display = 'flex';
                        metodoPagamento = 'installment';
                    } else if (paymentMethod === 'bitcoin') {
                        if (installmentOptions) installmentOptions.style.display = 'none';
                        metodoPagamento = 'bitcoin';
                        if (!cotacaoBTC) {
                            obterCotacaoBitcoin().then(function(cotacao) {
                                cotacaoBTC = cotacao;
                                const resultado = pacoteResultadoModal;
                                if (resultado && resultado.style.display !== 'none') {
                                    calcularPacoteBtn.click();
                                }
                            });
                        } else {
                            const resultado = pacoteResultadoModal;
                            if (resultado && resultado.style.display !== 'none') {
                                calcularPacoteBtn.click();
                            }
                        }
                    } else if (paymentMethod === 'ethereum') {
                        if (installmentOptions) installmentOptions.style.display = 'none';
                        metodoPagamento = 'ethereum';
                        if (!cotacaoETH) {
                            obterCotacaoEthereum().then(function(cotacao) {
                                cotacaoETH = cotacao;
                                const resultado = pacoteResultadoModal;
                                if (resultado && resultado.style.display !== 'none') {
                                    calcularPacoteBtn.click();
                                }
                            });
                        } else {
                            const resultado = pacoteResultadoModal;
                            if (resultado && resultado.style.display !== 'none') {
                                calcularPacoteBtn.click();
                            }
                        }
                    } else {
                        if (installmentOptions) installmentOptions.style.display = 'none';
                        metodoPagamento = 'cash';
                    }
                });
            });

            const installmentSelect = document.getElementById('pacoteInstallmentCount');
            if (installmentSelect) {
                installmentSelect.addEventListener('change', function() {
                    numParcelasSelecionadas = parseInt(this.value) || 2;
                    if (metodoPagamento === 'installment') {
                        const resultado = pacoteResultadoModal;
                        if (resultado && resultado.style.display !== 'none') {
                            calcularPacoteBtn.click();
                        }
                    }
                });
            }

            cashBtn.classList.add('payment-btn--active');
            installmentBtn.classList.remove('payment-btn--active');
            bitcoinBtn.classList.remove('payment-btn--active');
            ethereumBtn.classList.remove('payment-btn--active');
            if (installmentOptions) installmentOptions.style.display = 'none';
            metodoPagamento = 'cash';
        }

        // ============================================================
        // ABRIR MODAL
        // ============================================================
        function abrirModal() {
            if (!modal) return;
            modal.style.display = 'flex';
            document.body.style.overflow = 'hidden';

            window.preencherTipoSelect();
            if (pacoteResultadoModal) {
                pacoteResultadoModal.innerHTML = '';
                pacoteResultadoModal.style.display = 'none';
            }

            pacoteQuantidadeModal.value = 1;

            criarCampoLimpeza();
            criarCampoJogos();
            criarCampoAntivirus();
            criarCampoOffice();
            criarCampoImpressora();
            organizarCamposWizard();
            mostrarEtapaWizard(0, false);

            const tipo = pacoteTipoModal.value;
            const so = pacoteSOModal.value;
            definirServicosAutomaticos(tipo, so);

            window.atualizarBaseInfo(tipo, so);
            window.atualizarIconeSO(so);
            window.atualizarIconeTipo(tipo);

            configurarPagamentoGerador();
            cotacaoBTC = null;
            cotacaoETH = null;

            setTimeout(function() {
                criarInputComBotoes(pacoteQuantidadeModal, 1, 150, 1);
            }, 50);
        }

        // ============================================================
        // FECHAR MODAL
        // ============================================================
        function fecharModal() {
            if (!modal) return;
            modal.style.display = 'none';
            document.body.style.overflow = '';
        }

        abrirGeradorBtn.addEventListener('click', abrirModal);
        modalClose.addEventListener('click', fecharModal);
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && modal && modal.style.display === 'flex') {
                fecharModal();
            }
        });

        // ============================================================
        // VARIÁVEIS AUXILIARES (CONSTANTES)
        // ============================================================
        const iconesSO = {
            'windows': 'fa-windows',
            'linux': 'fa-linux',
            'mac': 'fa-apple',
            'steam-machine': 'fa-steam',
            'steam-deck': 'fa-steam',
            'biglinux': 'fa-arch-linux'
        };

        const nomeSO = {
            'windows': 'Windows',
            'linux': 'Linux',
            'mac': 'Mac OS',
            'steam-machine': 'Steam Machine',
            'steam-deck': 'Steam Deck',
            'biglinux': 'Big Linux'
        };

        const nomeTipoExibicao = {
            'standard': 'Standard',
            'educacional': 'Educacional',
            'pro': 'Pro',
            'gamer': 'Gamer',
            'premium': 'Premium',
            'enterprise': 'Enterprise'
        };

        window.atualizarIconeTipo = function(tipo) {
            if (!tipoIcon) return;
            const iconesTipo = {
                'standard': 'fa-desktop',
                'educacional': 'fa-graduation-cap',
                'pro': 'fa-briefcase',
                'gamer': 'fa-gamepad',
                'premium': 'fa-crown',
                'enterprise': 'fa-building'
            };
            const icone = iconesTipo[tipo] || 'fa-desktop';
            tipoIcon.className = 'pacote-modal__select-icon fa-solid ' + icone;
            void tipoIcon.offsetWidth;
        };

        window.atualizarIconeSO = function(so) {
            if (!soIcon) return;
            const familiasSO = {
                'windows': 'fa-brands',
                'linux': 'fa-brands',
                'mac': 'fa-brands',
                'steam-machine': 'fa-brands',
                'steam-deck': 'fa-brands',
                'biglinux': 'fa-brands'
            };
            const icone = iconesSO[so] || 'fa-desktop';
            const familia = familiasSO[so] || 'fa-solid';
            soIcon.className = 'pacote-modal__select-icon ' + familia + ' ' + icone;
            void soIcon.offsetWidth;
        };

        window.popularSistemasOperacionais = function(tipo) {
            if (!pacoteSOModal) return;
            let categoriaBase = tipo;
            if (tipo === 'enterprise') categoriaBase = 'premium';

            const servicosDoTipo = servicosGlobais.filter(function(s) {
                if (categoriaBase === 'go') {
                    return s.categoria === 'formatacao' && s.sistema === 'biglinux';
                } else if (categoriaBase === 'standard') {
                    return s.categoria === 'formatacao' && s.sistema !== 'biglinux';
                } else {
                    return s.categoria === categoriaBase;
                }
            });

            const sistemas = [];
            servicosDoTipo.forEach(function(s) {
                if (s.sistema && s.sistema !== 'outros' && sistemas.indexOf(s.sistema) === -1) {
                    sistemas.push(s.sistema);
                }
            });

            const ordem = ['windows', 'linux', 'mac', 'steam-machine', 'steam-deck', 'biglinux'];
            sistemas.sort(function(a, b) { return ordem.indexOf(a) - ordem.indexOf(b); });

            if (sistemas.length === 0) sistemas.push('windows');

            pacoteSOModal.innerHTML = '';
            sistemas.forEach(function(sistema) {
                const option = document.createElement('option');
                option.value = sistema;
                option.textContent = nomeSO[sistema] || sistema.charAt(0).toUpperCase() + sistema.slice(1);
                pacoteSOModal.appendChild(option);
            });

            if (sistemas.indexOf(soSelecionado) !== -1) {
                pacoteSOModal.value = soSelecionado;
            } else {
                pacoteSOModal.value = sistemas[0];
            }

            window.atualizarIconeSO(pacoteSOModal.value);
            window.atualizarBaseInfo(tipo, pacoteSOModal.value);
            if (typeof definirServicosAutomaticos === 'function') {
                definirServicosAutomaticos(tipo, pacoteSOModal.value);
            }
        };

        window.atualizarBaseInfo = function(tipo, so) {
            if (!baseInfoModal) return;
            const resultado = obterServicoBase(tipo, so);
            if (resultado.servico) {
                const precoStr = resultado.servico.preco.replace(/[^0-9,]/g, '').replace(',', '.');
                const precoBase = parseFloat(precoStr);
                if (!isNaN(precoBase)) {
                    baseInfoModal.innerHTML = 'Base utilizada: <strong>' + resultado.descricaoBase + '</strong> — ' +
                        resultado.servico.preco + ' por PC';
                } else {
                    baseInfoModal.innerHTML = 'Base utilizada: <strong>' + resultado.descricaoBase + '</strong>';
                }
            } else {
                baseInfoModal.innerHTML = '⚠️ Nenhum serviço base encontrado.';
            }
        };

        window.preencherTipoSelect = function() {
            if (!pacoteTipoModal) return;
            let tipoAtual = tipoSelecionado;
            if (tipoAtual === 'go') tipoAtual = 'standard';
            let optionExists = false;
            for (let i = 0; i < pacoteTipoModal.options.length; i++) {
                if (pacoteTipoModal.options[i].value === tipoAtual) {
                    optionExists = true;
                    break;
                }
            }
            if (optionExists) {
                pacoteTipoModal.value = tipoAtual;
            } else {
                pacoteTipoModal.value = 'standard';
            }
            window.atualizarIconeTipo(pacoteTipoModal.value);
            window.popularSistemasOperacionais(pacoteTipoModal.value);
        };

        pacoteTipoModal.addEventListener('change', function() {
            const tipo = this.value;
            window.atualizarIconeTipo(tipo);
            window.popularSistemasOperacionais(tipo);
            if (pacoteResultadoModal) {
                pacoteResultadoModal.innerHTML = '';
                pacoteResultadoModal.style.display = 'none';
            }
            const so = pacoteSOModal.value;
            definirServicosAutomaticos(tipo, so);
            cotacaoBTC = null;
            cotacaoETH = null;
        });

        pacoteSOModal.addEventListener('change', function() {
            const tipo = pacoteTipoModal.value;
            const so = this.value;
            window.atualizarIconeSO(so);
            window.atualizarBaseInfo(tipo, so);
            if (pacoteResultadoModal) {
                pacoteResultadoModal.innerHTML = '';
                pacoteResultadoModal.style.display = 'none';
            }
            definirServicosAutomaticos(tipo, so);
            cotacaoBTC = null;
            cotacaoETH = null;
        });

        // ============================================================
        // FUNÇÃO PARA GERAR PDF (COM FORMATAÇÃO APRIMORADA PARA CRIPTO)
        // ============================================================
        let bibliotecasPdfPromise;

        function carregarScript(src) {
            return new Promise(function(resolve, reject) {
                const script = document.createElement('script');
                script.src = src;
                script.onload = resolve;
                script.onerror = function() {
                    reject(new Error('Não foi possível carregar a biblioteca de PDF.'));
                };
                document.head.appendChild(script);
            });
        }

        function carregarBibliotecasPdf() {
            if (!bibliotecasPdfPromise) {
                bibliotecasPdfPromise = carregarScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js')
                    .then(function() {
                        return carregarScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.31/jspdf.plugin.autotable.min.js');
                    })
                    .catch(function(error) {
                        bibliotecasPdfPromise = null;
                        throw error;
                    });
            }
            return bibliotecasPdfPromise;
        }

        function gerarPDF(dados) {
            try {
                if (typeof window.jspdf === 'undefined' && typeof jspdf === 'undefined') {
                    throw new Error('A biblioteca jsPDF não foi carregada.');
                }

                const jsPDFLib = window.jspdf || jspdf;
                const doc = new jsPDFLib.jsPDF('p', 'mm', 'a4');
                const pageWidth = 210;
                const pageHeight = doc.internal.pageSize.getHeight();
                const margin = 18;
                let currentY = 48;

                const corPrimaria = [16, 185, 129];
                const corMarca = [18, 54, 48];
                const corTexto = [30, 30, 30];
                const corTextoClaro = [100, 100, 100];
                const corLinhaAlternada = [250, 250, 250];

                doc.setFillColor(corMarca[0], corMarca[1], corMarca[2]);
                doc.rect(0, 0, pageWidth, 34, 'F');
                doc.setFontSize(19);
                doc.setTextColor(255, 255, 255);
                doc.setFont('helvetica', 'bold');
                doc.text('Leandro Stanger', margin, 15);

                doc.setFontSize(9);
                doc.setFont('helvetica', 'normal');
                doc.text('SOLUÇÕES EM INFORMÁTICA', margin, 22);
                doc.setFontSize(8);
                doc.text('Nova Veneza - SC  |  WhatsApp (48) 99644-6508', pageWidth - margin, 20, { align: 'right' });

                doc.setFontSize(18);
                doc.setTextColor(corTexto[0], corTexto[1], corTexto[2]);
                doc.setFont('helvetica', 'bold');
                doc.text('ORÇAMENTO', margin, currentY);

                const numOrcamento = 'ORC-' + new Date().getFullYear() + '-' + String(Math.floor(Math.random() * 9999) + 1000).padStart(4, '0');
                doc.setFontSize(8.5);
                doc.setTextColor(corTextoClaro[0], corTextoClaro[1], corTextoClaro[2]);
                doc.setFont('helvetica', 'normal');
                doc.text('Nº ' + numOrcamento, pageWidth - margin, currentY - 2, { align: 'right' });

                const dataAtual = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
                const dataValidade = new Date();
                dataValidade.setDate(dataValidade.getDate() + 7);
                const dataValidadeStr = dataValidade.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });

                doc.setFontSize(8);
                doc.text('Emissão: ' + dataAtual, pageWidth - margin, currentY + 4, { align: 'right' });
                doc.text('Válido até: ' + dataValidadeStr, pageWidth - margin, currentY + 8, { align: 'right' });
                currentY += 12;

                currentY += 8;

                const tableData = [
                    ['Item', 'Quantidade', 'Valor Unitário', 'Total']
                ];

                const addRow = function(item, qtd, unitario, total) {
                    tableData.push([
                        item,
                        qtd,
                        'R$ ' + unitario.toFixed(2).replace('.', ','),
                        'R$ ' + total.toFixed(2).replace('.', ',')
                    ]);
                };

                const totalFormatacao = dados.totalFormatacao || 0;
                const precoBase = dados.valorUnitario || 0;
                const descontoAplicado = dados.desconto ? parseFloat(dados.desconto) / 100 : 0;
                const totalOriginal = dados.totalOriginal || totalFormatacao;

                addRow('Formatação ' + dados.tipo + ' - ' + dados.so, dados.qtd + ' PC' + (dados.qtd > 1 ? 's' : ''), precoBase, totalFormatacao);

                if (dados.limpezaQtd > 0) {
                    const totalLimpeza = dados.limpezaTotal || 0;
                    const precoLimpeza = (totalLimpeza / dados.limpezaQtd) || 0;
                    addRow('Limpeza Interna', dados.limpezaQtd + ' PC' + (dados.limpezaQtd > 1 ? 's' : ''), precoLimpeza, totalLimpeza);
                }

                if (dados.antivirusQtd > 0) {
                    const totalAntivirus = dados.antivirusTotal || 0;
                    const precoAntivirus = (totalAntivirus / dados.antivirusQtd) || 0;
                    addRow('Antivírus (' + dados.antivirusNome + ')', dados.antivirusQtd + ' PC' + (dados.antivirusQtd > 1 ? 's' : ''), precoAntivirus, totalAntivirus);
                }

                if (dados.officeQtd > 0) {
                    const totalOffice = dados.officeTotal || 0;
                    const precoOffice = (totalOffice / dados.officeQtd) || 0;
                    addRow('Pacote Office (' + dados.officeNome + ')', dados.officeQtd + ' PC' + (dados.officeQtd > 1 ? 's' : ''), precoOffice, totalOffice);
                }

                if (dados.impressoraQtd > 0) {
                    const totalImpressora = dados.impressoraTotal || 0;
                    const precoImpressora = (totalImpressora / dados.impressoraQtd) || 0;
                    const labelImp = dados.impressoraBrinde ? 'Instalação Impressora (Brinde)' : 'Instalação Impressora';
                    addRow(labelImp, dados.impressoraQtd + ' PC' + (dados.impressoraQtd > 1 ? 's' : ''), precoImpressora, totalImpressora);
                }

                if (dados.jogosQtd > 0) {
                    const totalJogos = dados.jogosTotal || 0;
                    const precoJogos = (totalJogos / dados.jogosQtd) || 0;
                    const labelJogos = dados.jogosNivel ? 'Pacote de Jogos ' + dados.jogosNivel : 'Pacote de Jogos';
                    addRow(labelJogos, dados.jogosQtd + ' PC' + (dados.jogosQtd > 1 ? 's' : ''), precoJogos, totalJogos);
                }

                const subtotal = totalOriginal;

                let formaPagamento = 'À Vista';
                let detalheFinal = '';
                if (dados.isInstallment) {
                    formaPagamento = 'Parcelado em ' + dados.numParcelas + 'x';
                    detalheFinal = 'Parcela: R$ ' + dados.valorParcela.toFixed(2).replace('.', ',') +
                        ' | Juros: R$ ' + dados.jurosTotal.toFixed(2).replace('.', ',') +
                        ' | Taxa estimada: ' + formatarTaxaJurosMensal(dados.taxaJurosMensal) + ' ao mês';
                } else if (dados.isBitcoin) {
                    formaPagamento = 'Bitcoin (BTC)';
                    const valorBTC = typeof dados.valorBTC === 'number' ? dados.valorBTC.toFixed(8) : '0,00000000';
                    const cotacao = typeof dados.cotacaoBTC === 'number' ? 'R$ ' + dados.cotacaoBTC.toFixed(2).replace('.', ',') : '--';
                    detalheFinal = 'Valor em BTC: ' + valorBTC.replace('.', ',') + '  |  Cotação: ' + cotacao + '/BTC';
                } else if (dados.isEthereum) {
                    formaPagamento = 'Ethereum (ETH)';
                    const valorETH = typeof dados.valorETH === 'number' ? dados.valorETH.toFixed(6) : '0,000000';
                    const cotacao = typeof dados.cotacaoETH === 'number' ? 'R$ ' + dados.cotacaoETH.toFixed(2).replace('.', ',') : '--';
                    detalheFinal = 'Valor em ETH: ' + valorETH.replace('.', ',') + '  |  Cotação: ' + cotacao + '/ETH';
                }

                doc.autoTable({
                    startY: currentY,
                    head: [tableData[0]],
                    body: tableData.slice(1),
                    theme: 'plain',
                    styles: {
                        font: 'helvetica',
                        fontSize: 8.5,
                        textColor: [corTexto[0], corTexto[1], corTexto[2]],
                        cellPadding: { top: 4, bottom: 4, left: 6, right: 6 },
                        lineColor: [200, 200, 200],
                        lineWidth: 0.2,
                        fillColor: [255, 255, 255],
                    },
                    headStyles: {
                        fillColor: [corPrimaria[0], corPrimaria[1], corPrimaria[2]],
                        textColor: [255, 255, 255],
                        fontSize: 9,
                        fontStyle: 'bold',
                        halign: 'center',
                    },
                    columnStyles: {
                        0: { cellWidth: 50, halign: 'left' },
                        1: { cellWidth: 30, halign: 'center' },
                        2: { cellWidth: 40, halign: 'right' },
                        3: { cellWidth: 45, halign: 'right' },
                    },
                    alternateRowStyles: {
                        fillColor: [corLinhaAlternada[0], corLinhaAlternada[1], corLinhaAlternada[2]],
                    },
                    margin: { left: margin, right: margin },
                    pageBreak: 'auto',
                });

                const formatarValorPDF = function(valor) {
                    return 'R$ ' + valor.toFixed(2).replace('.', ',');
                };
                const resumoFinanceiro = [];
                if (descontoAplicado > 0) {
                    const valorDesconto = subtotal * descontoAplicado;
                    const totalComDesconto = subtotal - valorDesconto;
                    resumoFinanceiro.push([
                        { content: 'Subtotal', styles: { fontStyle: 'bold', fillColor: [245, 248, 246] } },
                        formatarValorPDF(subtotal),
                        { content: 'Desc. ' + (descontoAplicado * 100).toFixed(0) + '%', styles: { fontStyle: 'bold', fillColor: [245, 248, 246] } },
                        '- ' + formatarValorPDF(valorDesconto),
                        { content: 'Total', styles: { fontStyle: 'bold', fillColor: [245, 248, 246], textColor: corPrimaria } },
                        { content: formatarValorPDF(totalComDesconto), styles: { fontStyle: 'bold', textColor: corPrimaria } },
                    ]);
                } else {
                    resumoFinanceiro.push([
                        { content: 'Subtotal', styles: { fontStyle: 'bold', fillColor: [245, 248, 246] } },
                        formatarValorPDF(subtotal),
                        { content: 'Total', colSpan: 2, styles: { fontStyle: 'bold', fillColor: [245, 248, 246], textColor: corPrimaria } },
                        { content: formatarValorPDF(subtotal), colSpan: 2, styles: { fontStyle: 'bold', textColor: corPrimaria } },
                    ]);
                }
                resumoFinanceiro.push([
                    { content: 'Pagamento', styles: { fontStyle: 'bold', fillColor: [245, 248, 246] } },
                    {
                        content: formaPagamento + (detalheFinal ? '\n' + detalheFinal : ''),
                        colSpan: 3,
                        styles: { fontSize: 7.5 },
                    },
                    { content: 'Valor final', styles: { fontStyle: 'bold', fillColor: [245, 248, 246], textColor: corPrimaria } },
                    { content: formatarValorPDF(dados.valorFinal), styles: { fontStyle: 'bold', textColor: corPrimaria } },
                ]);

                doc.autoTable({
                    startY: doc.lastAutoTable.finalY + 2,
                    body: resumoFinanceiro,
                    theme: 'grid',
                    styles: {
                        font: 'helvetica',
                        fontSize: 8,
                        textColor: [corTexto[0], corTexto[1], corTexto[2]],
                        cellPadding: { top: 3, bottom: 3, left: 3, right: 3 },
                        lineColor: [220, 228, 224],
                        lineWidth: 0.2,
                        valign: 'middle',
                    },
                    columnStyles: {
                        0: { cellWidth: 24 },
                        1: { cellWidth: 28, halign: 'right' },
                        2: { cellWidth: 26 },
                        3: { cellWidth: 29, halign: 'right' },
                        4: { cellWidth: 30 },
                        5: { cellWidth: 37, halign: 'right' },
                    },
                    margin: { left: margin, right: margin },
                    pageBreak: 'auto',
                });

                let finalY = doc.lastAutoTable.finalY + 6;

                if (dados.brindes && dados.brindes.length > 0) {
                    doc.autoTable({
                        startY: finalY,
                        head: [['BENEFÍCIO INCLUSO', 'SITUAÇÃO']],
                        body: dados.brindes.map(function(brinde) {
                            return [brinde, 'Incluso no pacote'];
                        }),
                        theme: 'grid',
                        styles: {
                            font: 'helvetica',
                            fontSize: 8.5,
                            textColor: [corTexto[0], corTexto[1], corTexto[2]],
                            cellPadding: { top: 3.5, bottom: 3.5, left: 5, right: 5 },
                            lineColor: [220, 228, 224],
                            lineWidth: 0.15,
                        },
                        headStyles: {
                            fillColor: [corMarca[0], corMarca[1], corMarca[2]],
                            textColor: [255, 255, 255],
                            fontSize: 8,
                            fontStyle: 'bold',
                        },
                        columnStyles: {
                            0: { cellWidth: 130 },
                            1: {
                                cellWidth: 44,
                                halign: 'center',
                                fontStyle: 'bold',
                                textColor: [corPrimaria[0], corPrimaria[1], corPrimaria[2]],
                            },
                        },
                        alternateRowStyles: {
                            fillColor: [corLinhaAlternada[0], corLinhaAlternada[1], corLinhaAlternada[2]],
                        },
                        margin: { left: margin, right: margin },
                        pageBreak: 'auto',
                    });
                    finalY = doc.lastAutoTable.finalY + 8;
                } else {
                    finalY = finalY + 4;
                }

                doc.setFontSize(8.5);
                doc.setTextColor(corTextoClaro[0], corTextoClaro[1], corTextoClaro[2]);
                doc.setFont('helvetica', 'normal');
                let obs = 'Este orçamento é válido por 7 dias a partir da data de emissão.';
                obs += ' Os preços e condições podem ser alterados sem aviso prévio.';
                obs += ' Para contratação, entre em contato pelo WhatsApp (48) 99644-6508.';
                if (finalY > pageHeight - 34) {
                    doc.addPage();
                    finalY = 20;
                }
                const obsLines = doc.splitTextToSize(obs, pageWidth - (margin * 2));
                doc.text(obsLines, margin, finalY);
                finalY += (obsLines.length * 5) + 6;

                doc.setFontSize(9);
                doc.setTextColor(corPrimaria[0], corPrimaria[1], corPrimaria[2]);
                doc.setFont('helvetica', 'italic');
                doc.text('Agradecemos pela preferência!', pageWidth / 2, finalY, { align: 'center' });
                finalY += 8;

                const totalPaginas = doc.internal.getNumberOfPages();
                for (let pagina = 1; pagina <= totalPaginas; pagina++) {
                    doc.setPage(pagina);
                    doc.setDrawColor(220, 228, 224);
                    doc.setLineWidth(0.3);
                    doc.line(margin, pageHeight - 17, pageWidth - margin, pageHeight - 17);

                    doc.setFontSize(7.5);
                    doc.setTextColor(corTextoClaro[0], corTextoClaro[1], corTextoClaro[2]);
                    doc.setFont('helvetica', 'normal');
                    doc.text('Leandro Stanger  |  WhatsApp (48) 99644-6508', margin, pageHeight - 11);
                    doc.text('Página ' + pagina + ' de ' + totalPaginas, pageWidth - margin, pageHeight - 11, { align: 'right' });
                }

                const dataArquivo = new Date();
                const dia = String(dataArquivo.getDate()).padStart(2, '0');
                const mes = String(dataArquivo.getMonth() + 1).padStart(2, '0');
                const ano = dataArquivo.getFullYear();
                const nomeArquivo = 'Orcamento_de_formatacao_' + numOrcamento + '_' + dia + '_' + mes + '_' + ano + '.pdf';
                const pdfBlob = doc.output('blob');
                const pdfUrl = URL.createObjectURL(pdfBlob);
                const downloadLink = document.createElement('a');
                downloadLink.href = pdfUrl;
                downloadLink.download = nomeArquivo;
                document.body.appendChild(downloadLink);
                downloadLink.click();
                downloadLink.remove();
                window.setTimeout(function() {
                    URL.revokeObjectURL(pdfUrl);
                }, 1000);

            } catch (error) {
                console.error('Erro ao gerar PDF:', error);
                alert('Não foi possível gerar o PDF. ' + error.message);
            }
        }

        // ============================================================
        // CALCULAR PACOTE (COM BTC E ETH)
        // ============================================================
        calcularPacoteBtn.addEventListener('click', async function() {
            let tipo = pacoteTipoModal.value;
            let so = pacoteSOModal.value;
            let qtd = parseInt(pacoteQuantidadeModal.value) || 1;
            if (qtd < 1) qtd = 1;
            if (qtd > 150) qtd = 150;
            pacoteQuantidadeModal.value = qtd;

            let qtdLimpeza = 0;
            if (limpezaQtdInput && limpezaIndicador && limpezaIndicador.textContent === 'Sim') {
                qtdLimpeza = parseInt(limpezaQtdInput.value) || 0;
                if (qtdLimpeza > qtd) qtdLimpeza = qtd;
                if (qtdLimpeza < 0) qtdLimpeza = 0;
            }

            let qtdAntivirus = 0;
            let antivirusNome = 'Antivírus Gratuito';
            let precoAntivirusSelecionado = 0;

            if (antivirusQtdInput) {
                qtdAntivirus = parseInt(antivirusQtdInput.value) || 0;
                if (qtdAntivirus > qtd) qtdAntivirus = qtd;
                if (qtdAntivirus < 0) qtdAntivirus = 0;
            }

            if (antivirusSelect) {
                const selectedVal = antivirusSelect.value;
                const mapaNomes = {
                    'gratuito': 'Antivírus Gratuito',
                    '360-total-security': '360 Total Security Free',
                    'avg-free': 'AVG Antivirus Free',
                    'avast-free': 'Avast Free Antivirus',
                    'avira-free': 'Avira Free Security',
                    'kaspersky-standard': 'Kaspersky Standard',
                    'kaspersky-plus': 'Kaspersky Plus',
                    'kaspersky-premium': 'Kaspersky Premium'
                };

                if (selectedVal === 'outro' && antivirusOutroInput) {
                    antivirusNome = antivirusOutroInput.value.trim() || 'Outro antivírus';
                    precoAntivirusSelecionado = 0;
                } else {
                    antivirusNome = mapaNomes[selectedVal] || 'Antivírus';
                    precoAntivirusSelecionado = precosAntivirus[selectedVal] || 0;
                }
            }

            if (antivirusQtdInput && antivirusQtdInput.dataset.brinde === 'true' && antivirusSelect.value === 'kaspersky-premium') {
                precoAntivirusSelecionado = 0;
                antivirusNome = 'Kaspersky Premium (Brinde)';
            }
            if (antivirusQtdInput && antivirusQtdInput.dataset.brinde === 'true' && antivirusSelect.value === 'gratuito') {
                precoAntivirusSelecionado = 0;
                antivirusNome = 'Antivírus Gratuito (Brinde)';
            }

            const precoAntivirusAtual = precoAntivirusSelecionado;

            let qtdOffice = 0;
            let officeNome = 'Pacote Office Gratuito';
            let precoOfficeSelecionado = 0;

            if (officeQtdInput) {
                qtdOffice = parseInt(officeQtdInput.value) || 0;
                if (qtdOffice > qtd) qtdOffice = qtd;
                if (qtdOffice < 0) qtdOffice = 0;
            }

            if (officeSelect) {
                const selectedOffice = officeSelect.value;
                const nomesOfficeMap = {
                    'gratuito': 'Pacote Office Gratuito',
                    'libreoffice': 'LibreOffice (Gratuito)',
                    'wps': 'WPS Office (Gratuito)',
                    'onlyoffice': 'OnlyOffice (Gratuito)',
                    'craft-office': 'WordCraft, GridCraft e DeckCraft (Gratuito)',
                    'office': 'Pacote Office com Licença'
                };
                officeNome = nomesOfficeMap[selectedOffice] || 'Pacote Office';
                precoOfficeSelecionado = precosOffice[selectedOffice] || 0;
            }

            if (officeQtdInput && officeQtdInput.dataset.brinde === 'true' && officeSelect.value === 'office') {
                precoOfficeSelecionado = 0;
                officeNome = 'Pacote Office com Licença (Brinde)';
            }

            const precoOfficeAtual = precoOfficeSelecionado;

            let qtdImpressora = 0;
            let impressoraBrinde = false;
            if (impressoraQtdInput && impressoraIndicador && impressoraIndicador.textContent === 'Sim') {
                qtdImpressora = parseInt(impressoraQtdInput.value) || 0;
                if (qtdImpressora > qtd) qtdImpressora = qtd;
                if (qtdImpressora < 0) qtdImpressora = 0;
                const temBrinde = servicoTemBrindeImpressora(tipo, so) || (tipo === 'premium' || tipo === 'enterprise');
                impressoraBrinde = (impressoraQtdInput.dataset.brinde === 'true') || temBrinde;
            }

            let qtdJogos = 0;
            let jogosNivel = 'Nível 1';
            let precoJogosSelecionado = 0;
            let isJogosBrinde = false;
            if (jogosQtdInput && jogosIndicador && jogosIndicador.textContent === 'Sim') {
                qtdJogos = parseInt(jogosQtdInput.value) || 0;
                if (qtdJogos > qtd) qtdJogos = qtd;
                if (qtdJogos < 0) qtdJogos = 0;
                const nivel = jogosNivelAtual || 'nivel1';
                jogosNivel = {
                    'nivel1': 'Nível 1', 'nivel2': 'Nível 2', 'nivel3': 'Nível 3',
                    'nivel4': 'Nível 4', 'nivel5': 'Nível 5', 'nivel6': 'Nível 6'
                }[nivel] || 'Nível 1';
                isJogosBrinde = (jogosNivelBrinde && nivel === jogosNivelBrinde);
                if (isJogosBrinde) {
                    precoJogosSelecionado = 0;
                } else {
                    precoJogosSelecionado = precosJogos[nivel] || 0;
                }
            }

            const resultadoBase = obterServicoBase(tipo, so);
            const servicoBase = resultadoBase.servico;
            if (!servicoBase) {
                alert('Nenhum serviço encontrado para este tipo e sistema operacional.');
                return;
            }

            const precoStr = servicoBase.preco.replace(/[^0-9,]/g, '').replace(',', '.');
            const precoBase = parseFloat(precoStr);
            if (isNaN(precoBase)) {
                alert('Erro ao ler o preço do serviço.');
                return;
            }

            const percentualDesconto = calcularDesconto(qtd);
            const temDesconto = percentualDesconto > 0;

            let totalFormatacao = precoBase * qtd;
            let totalLimpeza = precoLimpeza * qtdLimpeza;
            let totalAntivirus = precoAntivirusAtual * qtdAntivirus;
            let totalOffice = precoOfficeAtual * qtdOffice;
            let totalImpressora = impressoraBrinde ? 0 : precoImpressora * qtdImpressora;
            let totalJogos = precoJogosSelecionado * qtdJogos;

            const totalFormatacaoComDesconto = totalFormatacao * (1 - percentualDesconto);
            const totalLimpezaComDesconto = totalLimpeza * (1 - percentualDesconto);
            const totalAntivirusComDesconto = totalAntivirus;
            const totalOfficeComDesconto = totalOffice;
            const totalImpressoraComDesconto = impressoraBrinde ? 0 : totalImpressora;
            const totalJogosComDesconto = totalJogos;
            const totalComDesconto = totalFormatacaoComDesconto + totalLimpezaComDesconto + totalAntivirusComDesconto + totalOfficeComDesconto + totalImpressoraComDesconto + totalJogosComDesconto;

            const isBitcoin = (metodoPagamento === 'bitcoin');
            const isEthereum = (metodoPagamento === 'ethereum');
            const isInstallment = (metodoPagamento === 'installment');
            let valorFinal = totalComDesconto;
            let detalhePagamento = 'à vista';
            let resultadoParcelamento = null;
            let numParcelas = 1;
            let valorBTC = null;
            let valorETH = null;
            let cotacaoBTCUsada = null;
            let cotacaoETHUsada = null;

            if (isInstallment) {
                numParcelas = numParcelasSelecionadas || 2;
                resultadoParcelamento = calcularParcelamento(totalComDesconto, numParcelas);
                valorFinal = resultadoParcelamento.valorTotalParcelado;
                detalhePagamento = numParcelas + 'x de ' + formatarMoeda(resultadoParcelamento.valorParcela) +
                    ' (juros: ' + formatarMoeda(resultadoParcelamento.jurosTotal) + ' | taxa estimada: ' +
                    formatarTaxaJurosMensal(resultadoParcelamento.taxaJurosMensal) + ' ao mês)';
            } else if (isBitcoin) {
                try {
                    cotacaoBTC = await obterCotacaoBitcoin();
                    cotacaoBTCUsada = cotacaoBTC;
                    valorBTC = totalComDesconto / cotacaoBTC;
                    detalhePagamento = formatarBitcoin(valorBTC) + ' (cotação: R$ ' + cotacaoBTC.toFixed(2).replace('.', ',') + '/BTC)';
                    valorFinal = totalComDesconto;
                } catch (error) {
                    alert('Erro ao obter cotação do Bitcoin. Tente novamente.');
                    return;
                }
            } else if (isEthereum) {
                try {
                    cotacaoETH = await obterCotacaoEthereum();
                    cotacaoETHUsada = cotacaoETH;
                    valorETH = totalComDesconto / cotacaoETH;
                    detalhePagamento = formatarEthereum(valorETH) + ' (cotação: R$ ' + cotacaoETH.toFixed(2).replace('.', ',') + '/ETH)';
                    valorFinal = totalComDesconto;
                } catch (error) {
                    alert('Erro ao obter cotação do Ethereum. Tente novamente.');
                    return;
                }
            } else {
                valorFinal = totalComDesconto;
                detalhePagamento = 'à vista';
            }

            let brindesGerador = [];

            const brindesDoServico = servicoBase.brindes || brindesPorId[servicoBase.id] || [];
            brindesDoServico.forEach(function(item) {
                if (!item.toLowerCase().includes('pacote de jogos')) {
                    brindesGerador.push(item);
                }
            });

            if (idsComBrindeSuporte.indexOf(servicoBase.id) !== -1 && qtd >= 3) {
                if (!brindesGerador.some(function(b) { return b.includes('suporte remoto'); })) {
                    brindesGerador.push('90 dias de suporte remoto');
                }
                if (!brindesGerador.some(function(b) { return b.includes('instruções'); })) {
                    brindesGerador.push('3 semanas de instruções');
                }
            }

            if (qtdJogos > 0 && jogosIndicador.textContent === 'Sim' && isJogosBrinde) {
                const labelJogo = 'Pacote de Jogos ' + jogosNivel + ' por PC';
                brindesGerador.push(labelJogo);
            }

            brindesGerador = brindesGerador.filter(function(item, index, self) {
                return self.indexOf(item) === index;
            });

            const formatarMoedaFn = function(valor) {
                return 'R$ ' + valor.toFixed(2).replace('.', ',');
            };

            let resultadoHtml = '';

            let detalheValor = '';
            const partes = [];
            partes.push('Formatação: ' + formatarMoedaFn(totalFormatacaoComDesconto));
            if (qtdLimpeza > 0) partes.push('Limpeza: ' + formatarMoedaFn(totalLimpezaComDesconto));
            if (qtdAntivirus > 0) {
                if (precoAntivirusAtual === 0 && (antivirusNome.includes('Brinde') || antivirusNome.includes('Gratuito') || antivirusNome.includes('Free'))) {
                    partes.push('Antivírus: ' + antivirusNome + ' (gratuito)');
                } else {
                    partes.push('Antivírus: ' + formatarMoedaFn(totalAntivirus) + ' (' + antivirusNome + ')');
                }
            }
            if (qtdOffice > 0) {
                if (precoOfficeAtual === 0 && officeNome.includes('Brinde')) {
                    partes.push('Pacote Office: ' + officeNome + ' (gratuito)');
                } else {
                    partes.push('Pacote Office: ' + formatarMoedaFn(totalOffice) + ' (' + officeNome + ')');
                }
            }
            if (qtdImpressora > 0) {
                if (impressoraBrinde) {
                    partes.push('Impressora: Brinde (' + qtdImpressora + ' PCs)');
                } else {
                    partes.push('Impressora: ' + formatarMoedaFn(totalImpressora) + ' (' + qtdImpressora + ' PCs)');
                }
            }
            if (qtdJogos > 0) {
                partes.push('Jogos: ' + jogosNivel + ' (' + qtdJogos + ' PCs)');
            }
            detalheValor = partes.join(' | ');

            if (temDesconto || isInstallment || isBitcoin || isEthereum) {
                resultadoHtml += '<div class="pacote-modal__resultado--com-desconto">';
                let labelTexto = 'Valor ';
                if (isBitcoin) labelTexto += 'em Bitcoin';
                else if (isEthereum) labelTexto += 'em Ethereum';
                else if (isInstallment) labelTexto += 'parcelado';
                else labelTexto += 'com desconto';
                resultadoHtml += '<span class="pacote-modal__resultado-label"><i class="fa-solid fa-tag"></i> ' + labelTexto + '</span>';
                resultadoHtml += '<div>';
                if (temDesconto) {
                    resultadoHtml += '<span class="pacote-modal__resultado-preco--original">' + formatarMoedaFn(totalFormatacao + totalLimpeza + totalAntivirus + totalOffice + totalImpressora + totalJogos) + '</span>';
                }
                if (isBitcoin && valorBTC !== null) {
                    resultadoHtml += '<span class="pacote-modal__resultado-preco" style="font-size: 2.2rem;">' + formatarBitcoin(valorBTC) + '</span>';
                    resultadoHtml += '<div style="font-size: 0.9rem; color: var(--color-text-muted);">' + formatarMoedaFn(totalComDesconto) + ' (cotação: R$ ' + cotacaoBTCUsada.toFixed(2).replace('.', ',') + '/BTC)</div>';
                } else if (isEthereum && valorETH !== null) {
                    resultadoHtml += '<span class="pacote-modal__resultado-preco" style="font-size: 2.2rem;">' + formatarEthereum(valorETH) + '</span>';
                    resultadoHtml += '<div style="font-size: 0.9rem; color: var(--color-text-muted);">' + formatarMoedaFn(totalComDesconto) + ' (cotação: R$ ' + cotacaoETHUsada.toFixed(2).replace('.', ',') + '/ETH)</div>';
                } else {
                    resultadoHtml += '<span class="pacote-modal__resultado-preco">' + formatarMoedaFn(valorFinal) + '</span>';
                }
                resultadoHtml += '</div>';
                if (temDesconto && !isBitcoin && !isEthereum) {
                    resultadoHtml += '<span class="pacote-modal__resultado-economia"><i class="fa-solid fa-circle-arrow-down"></i> Desconto de ' + formatarPorcentagem(percentualDesconto) + ' (formatação e limpeza)</span>';
                }
                if (isInstallment) {
                    resultadoHtml += '<span class="pacote-modal__resultado-economia" style="margin-left: 6px;"><i class="fa-solid fa-credit-card"></i> ' + detalhePagamento + '</span>';
                }
                if (isBitcoin) {
                    resultadoHtml += '<span class="pacote-modal__resultado-economia" style="margin-left: 6px;"><i class="fa-brands fa-bitcoin"></i> ' + detalhePagamento + '</span>';
                }
                if (isEthereum) {
                    resultadoHtml += '<span class="pacote-modal__resultado-economia" style="margin-left: 6px;"><i class="fa-brands fa-ethereum"></i> ' + detalhePagamento + '</span>';
                }
                if (detalheValor) {
                    resultadoHtml += '<div style="font-size: 0.8rem; color: var(--color-text-muted); margin-top: 6px;">' + detalheValor + '</div>';
                }
                resultadoHtml += '</div>';
            } else {
                resultadoHtml += '<div class="pacote-modal__resultado--sem-desconto">';
                resultadoHtml += '<span class="pacote-modal__resultado-label"><i class="fa-solid fa-box"></i> Valor total</span>';
                resultadoHtml += '<span class="pacote-modal__resultado-preco">' + formatarMoedaFn(valorFinal) + '</span>';
                if (qtd > 1) {
                    resultadoHtml += '<div class="pacote-modal__resultado-detalhe">' + formatarMoedaFn(precoBase) + ' x ' + qtd + ' PCs</div>';
                }
                if (qtdLimpeza > 0) {
                    resultadoHtml += '<div style="font-size: 0.8rem; color: var(--color-text-muted);">+ Limpeza: ' + formatarMoedaFn(totalLimpeza) + ' (' + qtdLimpeza + ' PCs)</div>';
                }
                if (qtdAntivirus > 0) {
                    if (precoAntivirusAtual === 0 && (antivirusNome.includes('Brinde') || antivirusNome.includes('Gratuito') || antivirusNome.includes('Free'))) {
                        resultadoHtml += '<div style="font-size: 0.8rem; color: var(--color-primary-light);">+ Antivírus: ' + antivirusNome + ' (gratuito)</div>';
                    } else {
                        resultadoHtml += '<div style="font-size: 0.8rem; color: var(--color-text-muted);">+ Antivírus: ' + formatarMoedaFn(totalAntivirus) + ' (' + antivirusNome + ')</div>';
                    }
                }
                if (qtdOffice > 0) {
                    if (precoOfficeAtual === 0 && officeNome.includes('Brinde')) {
                        resultadoHtml += '<div style="font-size: 0.8rem; color: var(--color-primary-light);">+ Pacote Office: ' + officeNome + ' (gratuito)</div>';
                    } else {
                        resultadoHtml += '<div style="font-size: 0.8rem; color: var(--color-text-muted);">+ Pacote Office: ' + formatarMoedaFn(totalOffice) + ' (' + officeNome + ')</div>';
                    }
                }
                if (qtdImpressora > 0) {
                    if (impressoraBrinde) {
                        resultadoHtml += '<div style="font-size: 0.8rem; color: var(--color-primary-light);">+ Impressora: Brinde (' + qtdImpressora + ' PCs)</div>';
                    } else {
                        resultadoHtml += '<div style="font-size: 0.8rem; color: var(--color-text-muted);">+ Impressora: ' + formatarMoedaFn(totalImpressora) + ' (' + qtdImpressora + ' PCs)</div>';
                    }
                }
                if (qtdJogos > 0) {
                    resultadoHtml += '<div style="font-size: 0.8rem; color: var(--color-text-muted);">+ Jogos: ' + jogosNivel + ' (' + qtdJogos + ' PCs)</div>';
                }
                resultadoHtml += '</div>';
            }

            if (brindesGerador.length > 0) {
                const itensBrindeGerador = brindesGerador.map(function(item) {
                    let icone = 'fa-gift';
                    if (item.includes('MS Office') || item.includes('Pacote Office')) icone = 'fa-file-word';
                    else if (item.includes('Kaspersky')) icone = 'fa-shield-halved';
                    else if (item.includes('Instalações de Softwares')) icone = 'fa-download';
                    else if (item.includes('suporte')) icone = 'fa-headset';
                    else if (item.includes('instruções')) icone = 'fa-graduation-cap';
                    else if (item.includes('Desconto')) icone = 'fa-percent';
                    else if (item.includes('Atendimento')) icone = 'fa-clock';
                    else if (item.includes('Garantia')) icone = 'fa-shield-check';
                    else if (item.includes('Impressora')) icone = 'fa-print';
                    else if (item.includes('Limpeza')) icone = 'fa-broom';
                    return '<div><i class="fa-solid ' + icone + '" style="color: var(--color-primary-light); width: 22px; display: inline-block;"></i> ' + item + '</div>';
                }).join('');

                resultadoHtml += '<div style="margin-top: 18px; padding: 16px 20px; background: linear-gradient(135deg, rgba(16,185,129,0.10), rgba(16,185,129,0.03)); border-radius: 12px; border: 1px solid rgba(16,185,129,0.20);">';
                resultadoHtml += '<div style="font-weight: 700; color: var(--color-primary-light); font-size: 1rem; margin-bottom: 8px;"><i class="fa-solid fa-gift" style="margin-right: 8px;"></i> Brindes inclusos no pacote</div>';
                resultadoHtml += '<div style="display: flex; flex-direction: column; gap: 6px; font-size: 0.9rem; color: var(--color-text-secondary);">';
                resultadoHtml += itensBrindeGerador;
                resultadoHtml += '</div></div>';
            }

            let mensagem = 'Olá! Gostaria de solicitar um pacote de ' + qtd + ' PCs para Formatação ' +
                nomeTipoExibicao[tipo] + ' (' + (nomeSO[so] || so) + ').';
            if (qtdLimpeza > 0) {
                mensagem += ' Incluindo limpeza em ' + qtdLimpeza + ' PCs.';
            }
            if (qtdAntivirus > 0) {
                mensagem += ' Incluindo antivírus (' + antivirusNome + ') em ' + qtdAntivirus + ' PCs.';
            }
            if (qtdOffice > 0) {
                mensagem += ' Incluindo Pacote Office (' + officeNome + ') em ' + qtdOffice + ' PCs.';
            }
            if (qtdImpressora > 0) {
                mensagem += ' Incluindo instalação de impressora em ' + qtdImpressora + ' PCs' + (impressoraBrinde ? ' (brinde)' : '') + '.';
            }
            if (qtdJogos > 0) {
                mensagem += ' Incluindo pacote de jogos ' + jogosNivel + ' em ' + qtdJogos + ' PCs.';
            }
            if (isBitcoin && valorBTC !== null) {
                mensagem += ' Valor: ' + formatarBitcoin(valorBTC) + ' (' + formatarMoedaFn(valorFinal) + ' na cotação atual).';
            } else if (isEthereum && valorETH !== null) {
                mensagem += ' Valor: ' + formatarEthereum(valorETH) + ' (' + formatarMoedaFn(valorFinal) + ' na cotação atual).';
            } else {
                mensagem += ' Valor: ' + formatarMoedaFn(valorFinal);
            }
            if (temDesconto && !isBitcoin && !isEthereum) {
                mensagem += ' com ' + formatarPorcentagem(percentualDesconto) + ' de desconto (formatação e limpeza)';
            }
            if (isInstallment) {
                mensagem += ' parcelado em ' + numParcelas + 'x (' + detalhePagamento + ')';
            } else if (!isBitcoin && !isEthereum) {
                mensagem += ' à vista';
            }
            if (brindesGerador.length > 0) {
                mensagem += ' (com brindes: ' + brindesGerador.join(' + ') + ')';
            }
            mensagem += '.';
            const whatsappLink = 'https://wa.me/5548996446508?text=' + encodeURIComponent(mensagem);

            resultadoHtml += '<div class="pacote-modal__resultado-whatsapp" style="margin-top: 18px;">';
            resultadoHtml += '<a href="' + whatsappLink + '" target="_blank" class="btn btn--whatsapp" style="width: 100%;">';
            resultadoHtml += '<i class="fa-brands fa-whatsapp"></i> Solicitar orçamento';
            resultadoHtml += '</a>';
            resultadoHtml += '</div>';

            resultadoHtml += '<div style="margin-top: 12px; text-align: center;">';
            resultadoHtml += '<button type="button" id="gerarPDFBtn" class="btn btn--pdf" style="width: 100%;">';
            resultadoHtml += '<i class="fa-solid fa-file-pdf"></i> Baixar orçamento em PDF';
            resultadoHtml += '</button>';
            resultadoHtml += '</div>';

            pacoteResultadoModal.innerHTML = resultadoHtml;
            pacoteResultadoModal.style.display = 'block';

            const pdfBtn = document.getElementById('gerarPDFBtn');
            if (pdfBtn) {
                pdfBtn.addEventListener('click', function(event) {
                    event.preventDefault();
                    event.stopPropagation();
                    const textoOriginal = pdfBtn.innerHTML;
                    pdfBtn.disabled = true;
                    pdfBtn.textContent = 'Carregando PDF...';
                    const dadosPDF = {
                        tipo: nomeTipoExibicao[tipo] || tipo,
                        so: nomeSO[so] || so,
                        qtd: qtd,
                        valorUnitario: precoBase,
                        totalOriginal: totalComDesconto,
                        totalFormatacao: totalFormatacaoComDesconto,
                        desconto: temDesconto ? formatarPorcentagem(percentualDesconto) : null,
                        valorFinal: valorFinal,
                        isInstallment: isInstallment,
                        isBitcoin: isBitcoin,
                        isEthereum: isEthereum,
                        numParcelas: isInstallment ? numParcelas : null,
                        valorParcela: isInstallment ? resultadoParcelamento.valorParcela : null,
                        jurosTotal: isInstallment ? resultadoParcelamento.jurosTotal : null,
                        taxaJurosMensal: isInstallment ? resultadoParcelamento.taxaJurosMensal : null,
                        valorBTC: isBitcoin ? valorBTC : null,
                        cotacaoBTC: isBitcoin ? cotacaoBTCUsada : null,
                        valorETH: isEthereum ? valorETH : null,
                        cotacaoETH: isEthereum ? cotacaoETHUsada : null,
                        brindes: brindesGerador,
                        limpezaQtd: qtdLimpeza,
                        limpezaTotal: totalLimpezaComDesconto,
                        antivirusQtd: qtdAntivirus,
                        antivirusTotal: totalAntivirus,
                        antivirusNome: antivirusNome,
                        officeQtd: qtdOffice,
                        officeTotal: totalOffice,
                        officeNome: officeNome,
                        impressoraQtd: qtdImpressora,
                        impressoraTotal: totalImpressora,
                        impressoraBrinde: impressoraBrinde,
                        jogosQtd: qtdJogos,
                        jogosTotal: totalJogos,
                        jogosNivel: jogosNivel
                    };
                    carregarBibliotecasPdf()
                        .then(function() {
                            gerarPDF(dadosPDF);
                        })
                        .catch(function(error) {
                            console.error('Erro ao carregar as bibliotecas de PDF:', error);
                            alert(error.message);
                        })
                        .finally(function() {
                            pdfBtn.disabled = false;
                            pdfBtn.innerHTML = textoOriginal;
                        });
                });
            }
        });

        console.log('✅ Gerador de pacote configurado com sucesso! (versão 36.56)');
    }

    // ============================================================
    // 19. FALLBACK LOGO
    // ============================================================
    const logoImg = document.querySelector('.nav__logo-img');
    if (logoImg) {
        logoImg.addEventListener('error', function() {
            this.style.display = 'none';
            const fallback = this.nextElementSibling;
            if (fallback) fallback.style.display = 'flex';
        });
        if (logoImg.complete && logoImg.naturalWidth === 0) {
            logoImg.style.display = 'none';
            const fallback = logoImg.nextElementSibling;
            if (fallback) fallback.style.display = 'flex';
        }
    }

    // ============================================================
    // 20. INICIALIZAÇÃO
    // ============================================================
    carregarServicos().then(function() {
        configurarFiltros();
        console.log('✅ Inicialização concluída!');
    });

});