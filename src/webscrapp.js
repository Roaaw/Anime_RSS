const puppeteer = require('puppeteer');

async function scrapeAniChart() {
    const browser = await puppeteer.launch({ headless: true }); // Pode usar headless: false para ver o navegador
    const page = await browser.newPage();

    // Configurações para evitar detecção
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
    await page.setViewport({ width: 1200, height: 800 });

    // Acessa a página
    await page.goto('https://anichart.net', { waitUntil: 'networkidle2' });

    // Espera os elementos carregarem (ajuste conforme necessário)
    await page.waitForSelector('.airing-item');

    // Extrai os dados dos animes
    const animes = await page.evaluate(() => {
        const items = document.querySelectorAll('.airing-item');
        const results = [];

        items.forEach((item) => {
            const title = item.querySelector('.title')?.innerText.trim();
            const episode = item.querySelector('.episode')?.innerText.trim();
            const time = item.querySelector('.time')?.innerText.trim();

            if (title) {
                results.push({ title, episode, time });
            }
        });

        return results;
    });

    console.log(animes);
    await browser.close();
    return animes;
}

scrapeAniChart().catch(console.error);