document.addEventListener('DOMContentLoaded', () => {
    // Elementos DOM
    const discoveryList = document.getElementById('discoveryList');
    const loadingIndicator = document.getElementById('loadingIndicator');
    const tabs = document.querySelectorAll('.tab');
    const prevButton = document.getElementById('prev-page');
    const nextButton = document.getElementById('next-page');
    const pageInfo = document.getElementById('page-info');
    const searchInput = document.getElementById('searchInput');
    const clearSearch = document.getElementById('clearSearch');

    // Estado
    let currentSearchTerm = '';
    let watchedEpisodes = {};
    let allAiringAnimes = [];
    let monitoredAnimes = [];
    let activeTab = 'myList';
    let currentPage = 1;
    const itemsPerPage = 2;

    // Event Listeners
    document.addEventListener('keydown', (e) => {
        // Só funciona se o popup estiver aberto e com foco
        if (e.key === 'ArrowLeft') {
            goToPrevPage();
        } else if (e.key === 'ArrowRight') {
            goToNextPage();
        }
    });

    searchInput.addEventListener('input', (e) => {
        currentSearchTerm = e.target.value.toLowerCase();
        currentPage = 1; // Reset para a primeira página ao pesquisar
        renderActiveTab();
        updateResultsCount();
    });

    clearSearch.addEventListener('click', () => {
        searchInput.value = '';
        currentSearchTerm = '';
        currentPage = 1;
        renderActiveTab();
        updateResultsCount();
    });

    // Inicialização
    initExtension();

    // Event Listeners
    prevButton.addEventListener('click', goToPrevPage);
    nextButton.addEventListener('click', goToNextPage);

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            activeTab = tab.dataset.tab;
            currentPage = 1;
            renderActiveTab();
        });
    });

    // Funções de Paginação
    function goToPrevPage() {
        if (currentPage > 1) {
            currentPage--;
            renderActiveTab();
            // Adicione feedback visual (opcional)
            document.getElementById('prev-page').classList.add('click-feedback');
            setTimeout(() => {
                document.getElementById('prev-page').classList.remove('click-feedback');
            }, 200);
        }
    }

    function goToNextPage() {
        if (currentPage < totalPages()) {
            currentPage++;
            renderActiveTab();
            // Adicione feedback visual (opcional)
            document.getElementById('next-page').classList.add('click-feedback');
            setTimeout(() => {
                document.getElementById('next-page').classList.remove('click-feedback');
            }, 200);
        }
    }

    // Atualize a função totalPages para todas as abas
    function totalPages() {
        let items;
        if (activeTab === 'discovery') {
            items = filterBySearchTerm(allAiringAnimes);
        } else if (activeTab === 'myList') {
            items = filterBySearchTerm(monitoredAnimes);
        } else if (activeTab === 'toWatch') {
            items = filterBySearchTerm(monitoredAnimes.filter(anime => {
                const apiData = allAiringAnimes.find(a => a.id === anime.id);
                if (!apiData?.nextAiringEpisode) return false;
                const lastWatched = watchedEpisodes[anime.id] || 0;
                return apiData.nextAiringEpisode.episode > lastWatched;
            }));
        }

        return Math.max(1, Math.ceil(items.length / itemsPerPage));
    }

    function updatePaginationControls() {
        prevButton.disabled = currentPage <= 1;
        nextButton.disabled = currentPage >= totalPages();
        pageInfo.textContent = `Página ${currentPage} de ${totalPages()}`;
    }

    // Funções Principais
    async function initExtension() {
        loadingIndicator.style.display = 'block';
        discoveryList.style.display = 'none';

        await loadMonitoredAnimes();
        await fetchAiringAnimes();
        await loadWatchedEpisodes();

        renderActiveTab();

        loadingIndicator.style.display = 'none';
        discoveryList.style.display = 'block';
    }

    function renderActiveTab() {
        discoveryList.innerHTML = '';

        if (activeTab === 'discovery') {
            renderDiscoveryList();
        } else if (activeTab === 'myList') {
            renderMyList();
        } else if (activeTab === 'toWatch') {
            renderToWatchList();
        }

        updatePaginationControls();
    }

    async function fetchAiringAnimes() {
        try {
            const response = await fetch("https://graphql.anilist.co", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    query: `
                        query {
                            Page(page: 1, perPage: 50) {
                                media(
                                    type: ANIME,
                                    status: RELEASING,
                                    sort: POPULARITY_DESC
                                ) {
                                    id
                                    title {
                                        romaji
                                        english
                                        native
                                    }
                                    coverImage {
                                        large
                                    }
                                    nextAiringEpisode {
                                        episode
                                        airingAt
                                    }
                                }
                            }
                        }
                    `
                })
            });
            const data = await response.json();
            allAiringAnimes = data.data.Page.media;
            allAiringAnimes.sort((a, b) => {
                return a.nextAiringEpisode.airingAt - b.nextAiringEpisode.airingAt;
            });
        } catch (error) {
            console.error("Erro na busca:", error);
        }
    }

    // Substitua a função updateResultsCount por esta versão corrigida
    function updateResultsCount() {
        let count = 0;
        let items = [];

        if (activeTab === 'discovery') {
            items = filterBySearchTerm(allAiringAnimes);
        } else if (activeTab === 'myList') {
            items = filterBySearchTerm(monitoredAnimes);
        } else if (activeTab === 'toWatch') {
            items = monitoredAnimes.filter(anime => {
                const apiData = allAiringAnimes.find(a => a.id === anime.id);
                return apiData?.nextAiringEpisode?.episode > (watchedEpisodes[anime.id] || 0);
            });
            items = filterBySearchTerm(items);
        }

        count = items.length;
        document.querySelector('.search-container').setAttribute('data-count', `${count} resultados`);
    }
    // Funções de renderização atualizadas
    function renderDiscoveryList() {
        let filteredAnimes = filterBySearchTerm(allAiringAnimes);

        const start = (currentPage - 1) * itemsPerPage;
        const end = start + itemsPerPage;
        const paginatedAnimes = filteredAnimes.slice(start, end);

        discoveryList.innerHTML = '';

        if (filteredAnimes.length === 0) {
            discoveryList.innerHTML = `<div class="empty-message">${currentSearchTerm ? 'Nenhum resultado encontrado' : 'Nenhum anime em lançamento'}</div>`;
            return;
        }

        paginatedAnimes.forEach(anime => {
            const isMonitored = monitoredAnimes.some(a => a.id === anime.id);
            const card = createAnimeCard(anime, isMonitored);
            discoveryList.appendChild(card);
        });
    }

    function renderMyList() {
        // 1. Aplica filtro de pesquisa
        let filteredAnimes = filterBySearchTerm(monitoredAnimes);

        // 2. Ordenação
        filteredAnimes.sort((a, b) => {
            const aData = allAiringAnimes.find(x => x.id === a.id);
            const bData = allAiringAnimes.find(x => x.id === b.id);
            const dateA = aData?.nextAiringEpisode?.airingAt || 0;
            const dateB = bData?.nextAiringEpisode?.airingAt || 0;
            return dateA - dateB;
        });

        // 3. Paginação
        const start = (currentPage - 1) * itemsPerPage;
        const paginatedAnimes = filteredAnimes.slice(start, start + itemsPerPage);

        // Limpa e renderiza
        discoveryList.innerHTML = '';

        if (filteredAnimes.length === 0) {
            const message = currentSearchTerm
                ? `Nenhum resultado para "${currentSearchTerm}"`
                : 'Sua lista está vazia';
            discoveryList.innerHTML = `<div class="empty-message">${message}</div>`;
            return;
        }

        // Renderiza os cards
        paginatedAnimes.forEach(anime => {
            const fullAnimeData = allAiringAnimes.find(a => a.id === anime.id) || anime;
            const card = createAnimeCard(fullAnimeData, true);

            // Adiciona botão de remover
            const removeBtn = document.createElement('button');
            removeBtn.className = 'remove-btn';
            removeBtn.textContent = 'Remover';
            removeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                removeAnime(anime.id);
            });
            card.appendChild(removeBtn);

            discoveryList.appendChild(card);
        });
    }

    function createAnimeCard(anime, isMonitored) {
        const card = document.createElement('div');
        card.className = 'anime-card';

        if (anime.coverImage?.large) {
            const coverImg = document.createElement('img');
            coverImg.className = 'anime-cover';
            coverImg.src = anime.coverImage.large;
            coverImg.onerror = () => { coverImg.style.display = 'none'; };
            card.appendChild(coverImg);
        }

        const infoDiv = document.createElement('div');
        infoDiv.className = 'anime-info';

        const titleDiv = document.createElement('div');
        titleDiv.className = 'anime-title';
        titleDiv.textContent = anime.title?.romaji || anime.title?.english || anime.title?.native || anime.title;
        infoDiv.appendChild(titleDiv);

        const subtitles = [];
        if (anime.title?.english && anime.title.english !== anime.title.romaji) {
            subtitles.push(anime.title.english);
        }
        if (anime.title?.native) {
            subtitles.push(anime.title.native);
        }

        if (subtitles.length > 0) {
            const subtitleDiv = document.createElement('div');
            subtitleDiv.className = 'anime-subtitle';
            subtitleDiv.textContent = subtitles.join(' | ');
            infoDiv.appendChild(subtitleDiv);
        }

        if (anime.nextAiringEpisode) {
            const airingDiv = document.createElement('div');
            airingDiv.className = 'anime-airing';

            const nextEp = anime.nextAiringEpisode.episode;
            const airingDate = new Date(anime.nextAiringEpisode.airingAt * 1000);
            const formattedDate = airingDate.toLocaleString('pt-BR', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit'
            }).replace(/\./g, '');

            airingDiv.textContent = `Ep ${nextEp} • ${formattedDate}`;
            infoDiv.appendChild(airingDiv);
        }

        card.appendChild(infoDiv);

        if (!isMonitored) {
            const monitorBtn = document.createElement('button');
            monitorBtn.className = 'monitor-btn';
            monitorBtn.textContent = 'Monitorar';
            monitorBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleMonitorAnime(anime);
            });
            card.appendChild(monitorBtn);
        }

        return card;
    }

    function toggleMonitorAnime(anime) {
        const isMonitored = monitoredAnimes.some(a => a.id === anime.id);

        if (isMonitored) {
            monitoredAnimes = monitoredAnimes.filter(a => a.id !== anime.id);
        } else {
            monitoredAnimes.push({
                id: anime.id,
                title: anime.title?.romaji || anime.title?.english || anime.title?.native || anime.title,
                cover: anime.coverImage?.large
            });
        }

        chrome.storage.sync.set({ animes: monitoredAnimes }, () => {
            renderActiveTab();
        });
    }

    function removeAnime(animeId) {
        monitoredAnimes = monitoredAnimes.filter(a => a.id !== animeId);
        chrome.storage.sync.set({ animes: monitoredAnimes }, () => {
            renderActiveTab();
        });
    }

    function loadMonitoredAnimes() {
        return new Promise((resolve) => {
            chrome.storage.sync.get({ animes: [] }, (data) => {
                monitoredAnimes = data.animes;
                resolve();
            });
        });
    }
    ////
// Função auxiliar para filtrar por termo de pesquisa (reutilizável)
    function filterBySearchTerm(items) {
        if (!items || items.length === 0) return [];

        return items.filter(item => {
            // Verifica se o item tem a estrutura de anime da API ou da lista monitorada
            const title = item.title?.romaji ||
                item.title?.english ||
                item.title?.native ||
                item.title || ''; // Para itens da lista monitorada
            return title.toLowerCase().includes(currentSearchTerm);
        });
    }

// Atualize a função renderToWatchList
    function renderToWatchList() {
        // 1. Filtra por episódios não assistidos
        let filteredAnimes = monitoredAnimes.filter(anime => {
            const apiData = allAiringAnimes.find(a => a.id === anime.id);
            return apiData?.nextAiringEpisode?.episode > (watchedEpisodes[anime.id] || 0);
        });

        // 2. Aplica filtro de pesquisa
        filteredAnimes = filterBySearchTerm(filteredAnimes);

        // 3. Ordena por data de lançamento
        filteredAnimes.sort((a, b) => {
            const aData = allAiringAnimes.find(x => x.id === a.id);
            const bData = allAiringAnimes.find(x => x.id === b.id);
            return (aData?.nextAiringEpisode?.airingAt || 0) - (bData?.nextAiringEpisode?.airingAt || 0);
        });

        // 4. Aplica paginação
        const start = (currentPage - 1) * itemsPerPage;
        const end = start + itemsPerPage;
        const paginatedAnimes = filteredAnimes.slice(start, end);

        discoveryList.innerHTML = '';

        if (filteredAnimes.length === 0) {
            const message = currentSearchTerm
                ? `Nenhum anime encontrado para "${currentSearchTerm}"`
                : 'Nada para assistir no momento';
            discoveryList.innerHTML = `<div class="empty-message">${message}</div>`;
            return;
        }

        // Renderiza os cards
        paginatedAnimes.forEach(anime => {
            const apiData = allAiringAnimes.find(a => a.id === anime.id) || anime;
            const card = createAnimeCard(apiData, true);

            const lastWatched = watchedEpisodes[anime.id] || 0;
            const nextEpisode = apiData.nextAiringEpisode?.episode || 0;
            const maxWatched = nextEpisode - 1; // Último episódio disponível
            const airingDate = new Date(apiData.nextAiringEpisode.airingAt * 1000);

            // Controles de episódio
            const episodeControls = document.createElement('div');
            episodeControls.className = 'episode-controls';

            // Botão de diminuir
            const decreaseBtn = document.createElement('button');
            decreaseBtn.innerHTML = '−';
            decreaseBtn.className = 'episode-btn decrease';
            decreaseBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const newValue = Math.max(0, lastWatched - 1);
                updateWatchedEpisode(anime.id, newValue);
            });

            // Display do episódio atual
            const episodeDisplay = document.createElement('span');
            episodeDisplay.className = 'episode-display';
            episodeDisplay.textContent = `EP ${lastWatched}`;

            // Botão de aumentar
            const increaseBtn = document.createElement('button');
            increaseBtn.innerHTML = '+';
            increaseBtn.className = 'episode-btn increase';
            increaseBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const newValue = Math.min(maxWatched, lastWatched + 1);
                updateWatchedEpisode(anime.id, newValue);
            });

            // Barra de progresso
            const progressBar = document.createElement('div');
            progressBar.className = 'episode-progress';
            progressBar.innerHTML = `
            <span>Progresso: </span>
            <span class="progress-text">${lastWatched}/${maxWatched}</span>
        `;

            // Data de lançamento
            const releaseDate = document.createElement('div');
            releaseDate.className = 'release-date';
            releaseDate.textContent = `Lançamento: ${airingDate.toLocaleDateString('pt-BR')}`;

            // Monta os controles
            episodeControls.appendChild(decreaseBtn);
            episodeControls.appendChild(episodeDisplay);
            episodeControls.appendChild(increaseBtn);

            const infoContainer = card.querySelector('.anime-info');
            infoContainer.appendChild(progressBar);
            infoContainer.appendChild(releaseDate);
            infoContainer.appendChild(episodeControls);

            discoveryList.appendChild(card);
        });

        updatePaginationControls();
    }

    // Função auxiliar para atualizar episódios assistidos
    function updateWatchedEpisode(animeId, episodeNumber) {
        watchedEpisodes[animeId] = episodeNumber;
        chrome.storage.sync.set({ watchedEpisodes }, () => {
            renderActiveTab();
        });
    }

    function markAsWatched(animeId, episodeNumber) {
        watchedEpisodes[animeId] = episodeNumber - 1;

        // Atualiza o storage
        chrome.storage.sync.set({ watchedEpisodes }, () => {
            renderActiveTab(); // Recarrega a aba atual
        });
    }
    function loadWatchedEpisodes() {
        return new Promise((resolve) => {
            chrome.storage.sync.get({ watchedEpisodes: {} }, (data) => {
                watchedEpisodes = data.watchedEpisodes;
                resolve();
            });
        });
    }
});