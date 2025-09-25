const MONITORED_SITES = {
    'anroll.net': {
        checkInterval: 1, // minutos
        selector: '.episode-list .new', // seletor CSS para novos episódios
        domain: 'https://anroll.net'
    }
};

// Monitora sites periodicamente
chrome.alarms.create('checkSites', { periodInMinutes: 1 });

chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'checkSites') {
        checkMonitoredSites();
    }
});

async function checkMonitoredSites() {
    const { animes } = await chrome.storage.sync.get({ animes: [] });

    for (const [site, config] of Object.entries(MONITORED_SITES)) {
        try {
            const response = await fetch(`${config.domain}/api/recent`, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });

            const data = await response.json();
            const newEpisodes = data.filter(ep =>
                animes.some(anime =>
                    anime.title.toLowerCase().includes(ep.anime.toLowerCase())
                )
            );

            newEpisodes.forEach(episode => {
                showNotification(
                    `Novo episódio disponível!`,
                    `${episode.anime} - Episódio ${episode.number}`,
                    `${config.domain}${episode.url}`
                );
            });
        } catch (error) {
            console.error(`Erro ao verificar ${site}:`, error);
        }
    }
}

function showNotification(title, message, url) {
    chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icon128.png',
        title,
        message,
        buttons: [{ title: 'Assistir Agora' }]
    });

    chrome.notifications.onButtonClicked.addListener((notificationId, buttonIndex) => {
        if (buttonIndex === 0) {
            chrome.tabs.create({ url });
        }
    });
}
const checkAnrollReleases = async () => {
    try {
        const response = await fetch('https://anroll.net/lancamentos');
        const html = await response.text();
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');

        const episodes = Array.from(doc.querySelectorAll('.episode-item')).map(item => {
            return {
                title: item.querySelector('.episode-title').textContent.trim(),
                number: item.querySelector('.episode-number').textContent.trim(),
                url: item.querySelector('a').href,
                anime: item.querySelector('.anime-title').textContent.trim(),
                timestamp: new Date(item.querySelector('.episode-date').textContent.trim()).getTime()
            };
        });

        // Ordena do mais recente para o mais antigo
        episodes.sort((a, b) => b.timestamp - a.timestamp);

        // Verifica se há correspondência com animes monitorados
        const { animes } = await chrome.storage.sync.get({ animes: [] });
        const monitoredReleases = episodes.filter(ep =>
            animes.some(anime =>
                ep.anime.toLowerCase().includes(anime.title.toLowerCase())
            )
        );

        // Mostra notificação para novos lançamentos
        monitoredReleases.slice(0, 3).forEach(ep => {
            showEpisodeNotification(ep);
        });

        // Armazena o último lançamento verificado
        if (episodes[0]) {
            await chrome.storage.local.set({ lastAnrollCheck: episodes[0].timestamp });
        }

    } catch (error) {
        console.error('Erro ao verificar anroll.net:', error);
    }
};
//