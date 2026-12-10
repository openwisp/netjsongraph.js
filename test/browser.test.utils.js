import {Builder, By, until} from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome";
import netJsonMap from "../public/assets/data/netjsonmap.json";
import netJsonMultipleInterfaces from "../public/assets/data/netjson-multipleInterfaces.json";
import netJsonGraphFoldNodes from "../public/assets/data/netjsongraph-foldNodes.json";
import netJsonMapIndoorMap from "../public/assets/data/netjsonmap-indoormap.json";
import netJsonElementsLegend from "../public/assets/data/netjson-elementsLegend.json";
import netJsonGraphMultipleLinks from "../public/assets/data/netjsongraph-multipleLinks.json";
import geoJsonSample from "../public/assets/data/geojson-sample.json";
import {geojsonToNetjson} from "../src/js/netjsongraph.geojson";
import netJsonNodeTiles1 from "../public/assets/data/netjsonNodeTiles/1.json";
import netJsonAppendData1 from "../public/assets/data/netjsonAppendData/1.json";
import netJsonAppendData2 from "../public/assets/data/netjsonAppendData/2.json";
import netJsonAppendData3 from "../public/assets/data/netjsonAppendData/3.json";

const url = "http://0.0.0.0:8080";

export const getDriver = async ({mobileEmulation = false} = {}) => {
  try {
    const options = new chrome.Options();
    if (mobileEmulation) {
      options.setMobileEmulation({
        deviceMetrics: {width: 800, height: 600, pixelRatio: 1},
      });
    }
    options.addArguments("--headless=new");
    options.addArguments("--disable-dev-shm-usage");
    options.addArguments("--no-sandbox");
    options.addArguments("--remote-debugging-pipe");
    if (process.env.SE_CHROME) {
      options.setChromeBinaryPath(process.env.SE_CHROME);
    }
    const builder = new Builder().forBrowser("chrome").setChromeOptions(options);
    if (process.env.SE_CHROMEDRIVER) {
      builder.setChromeService(new chrome.ServiceBuilder(process.env.SE_CHROMEDRIVER));
    }
    return builder.build();
  } catch (err) {
    console.error("Failed to initialize driver:", err);
    throw err;
  }
};

export const urls = {
  basicUsage: `${url}/examples/netjsongraph.html`,
  geographicMap: `${url}/examples/netjsonmap.html`,
  indoorMap: `${url}/examples/netjsonmap-indoormap.html`,
  indoorMapOverlay: `${url}/examples/netjsonmap-indoormap-overlay.html`,
  customAttributes: `${url}/examples/netjsongraph-elementsLegend.html`,
  wifiClients: `${url}/examples/netjsongraph-wifi-clients.html`,
  geoJson: `${url}/examples/njg-geojson.html`,
  movingNode: `${url}/examples/netjsonmap-moving-node.html`,
  clustering: `${url}/examples/netjson-clustering.html`,
  leafletPlugins: `${url}/examples/netjsonmap-plugins.html`,
};

export const getElementByCss = async (driver, css, waitTime = 1000) => {
  try {
    return await driver.wait(until.elementLocated(By.css(css)), waitTime);
  } catch (err) {
    console.error("Error finding element:", css, err);
    return null;
  }
};

export const getElementByXpath = async (driver, xpath, waitTime = 1000) => {
  try {
    return await driver.wait(until.elementLocated(By.xpath(xpath)), waitTime);
  } catch (err) {
    console.error("Error finding element by XPath:", xpath, err);
    return null;
  }
};

export const getElementsByCss = async (driver, css, waitTime = 1000) => {
  try {
    return await driver.wait(until.elementsLocated(By.css(css)), waitTime);
  } catch (err) {
    console.error(`Error finding elements: ${css}`, err);
    return [];
  }
};

export const getRenderedNodesAndLinksCount = async (driver) => {
  try {
    const nodes = await driver.executeScript(`
      return document.querySelector('.njg-metaDataItems:nth-child(5) .njg-valueLabel').textContent;
    `);

    const links = await driver.executeScript(`
      return document.querySelector('.njg-metaDataItems:nth-child(6) .njg-valueLabel').textContent;
    `);
    const nodesRendered = parseInt(nodes, 10);
    const linksRendered = parseInt(links, 10);
    return {nodesRendered, linksRendered};
  } catch (error) {
    console.error("Error extracting nodes and links:", error);
    return {nodesRendered: 0, linksRendered: 0};
  }
};

export const getPresentNodesAndLinksCount = async (example) => {
  const mapping = {
    "Basic usage": netJsonMap,
    "Geographic map": netJsonMap,
    "Multiple interfaces": netJsonMultipleInterfaces,
    "Search elements": netJsonMap,
    "Data parse": netJsonMap,
    "Switch render mode": netJsonMap,
    "Switch graph mode": netJsonMap,
    "Nodes expand or fold": netJsonGraphFoldNodes,
    "Indoor map": netJsonMapIndoorMap,
    "Leaflet plugins": netJsonMap,
    "Custom attributes": netJsonElementsLegend,
    "Multiple links render": netJsonGraphMultipleLinks,
    "JSONDataUpdate using override option": netJsonNodeTiles1,
    "JSONDataUpdate using append option": netJsonAppendData1,
    "Multiple tiles render": netJsonMap,
    "Append data using arrays": {
      ...netJsonAppendData1,
      nodes: [
        ...netJsonAppendData1.nodes,
        ...netJsonAppendData2.nodes,
        ...netJsonAppendData3.nodes,
      ],
      links: [
        ...netJsonAppendData1.links,
        ...netJsonAppendData2.links,
        ...netJsonAppendData3.links,
      ],
    },
    "Geographic map with GeoJSON data": geojsonToNetjson(geoJsonSample),
    Clustering: netJsonMap,
  };
  if (!(example in mapping)) {
    throw new Error("Invalid example type");
  }
  const data = mapping[example];
  return {
    nodesPresent: data.nodes.length,
    linksPresent: data.links.length,
  };
};

export const captureConsoleErrors = async (driver) => {
  const logs = await driver.manage().logs().get("browser");
  // OSM tile 503s are upstream rate-limiting flakes — filter them so CI
  // does not red on unrelated infrastructure issues.
  const isIgnoredNoise = (msg) => {
    if (msg.includes("favicon.ico")) {
      return true;
    }
    // BFCache (back-forward cache) lifecycle message from Chrome internals.
    // Not an application error; unrelated to WebSocket or network issues.
    if (msg.includes("discarding_bfcache_client")) {
      return true;
    }
    if (
      msg.includes("WebSocket connection") &&
      msg.includes("Page entered Back-Forward Cache")
    ) {
      return true;
    }
    if (!msg.includes("503")) {
      return false;
    }
    const urlMatch = msg.match(/https?:\/\/[^\s"')]+/);
    if (!urlMatch) {
      return false;
    }
    try {
      const {hostname} = new URL(urlMatch[0]);
      return (
        hostname === "tile.openstreetmap.org" ||
        hostname.endsWith(".tile.openstreetmap.org")
      );
    } catch (error) {
      return false;
    }
  };
  return logs.filter(
    (log) => log.level.name === "SEVERE" && !isIgnoredNoise(log.message),
  );
};

export const printConsoleErrors = (errors) => {
  if (errors.length > 0) {
    process.stdout.write("Console Errors Detected:\n");
    errors.forEach((error) => {
      process.stdout.write(`${error.level.name}: ${error.message}\n`);
    });
  }
};

export const tearDown = async (driver) => {
  await driver.executeScript("window.sessionStorage.clear()");
  await driver.executeScript("window.localStorage.clear()");
  await driver.manage().deleteAllCookies();
  await driver.quit();
};
