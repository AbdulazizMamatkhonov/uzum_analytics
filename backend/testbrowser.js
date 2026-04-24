const puppeteer = require("puppeteer-extra");
const StealthPlugin = require("puppeteer-extra-plugin-stealth");
puppeteer.use(StealthPlugin());

(async () => {
  const browser = await puppeteer.launch({ headless: "new" });
  const page = await browser.newPage();

  await page.setRequestInterception(true);
  await page.setViewport({ width: 1920, height: 1080 });
  page.on("request", (request) => {
    const url = request.url();

    if (url.includes("graphql.uzum.uz") && request.method() === "POST") {
      const headers = request.headers();

      if (headers.authorization) {
        console.log("🔐 Found Authorization Header:");
        console.log(headers.authorization);

        // Optionally save it for later
        // fs.writeFileSync('token.txt', headers.authorization);
      }
    }

    request.continue();
  });

  await page.goto("https://uzum.uz", { waitUntil: "networkidle2" });

  // Interact or wait long enough to trigger the GraphQL call
  await page.waitForTimeout(10000);

  await browser.close();
})();
