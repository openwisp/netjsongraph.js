const fs = require("fs");
const path = require("path");

const cssDir = path.resolve(__dirname, "../src/css");

describe("netjsongraph CSS assets", () => {
  test("all external url() references in src/css resolve to existing files", () => {
    const cssFiles = fs.readdirSync(cssDir).filter((file) => file.endsWith(".css"));
    const missingAssets = [];
    const urlPattern = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;
    cssFiles.forEach((file) => {
      const filePath = path.join(cssDir, file);
      const content = fs.readFileSync(filePath, "utf8");
      let match = urlPattern.exec(content);
      while (match !== null) {
        const rawUrl = match[2].trim();
        if (!/^data:/i.test(rawUrl)) {
          const cleanRef = rawUrl.split(/[?#]/)[0];
          const resolvedPath = path.resolve(cssDir, cleanRef);
          if (!fs.existsSync(resolvedPath)) {
            missingAssets.push(`${file} -> ${rawUrl}`);
          }
        }
        match = urlPattern.exec(content);
      }
    });
    expect(missingAssets).toEqual([]);
  });

  test("@font-face for iconfont retains the embedded WOFF2 data URI", () => {
    const cssPath = path.join(cssDir, "netjsongraph.css");
    const content = fs.readFileSync(cssPath, "utf8");
    const fontFaceMatch = content.match(/@font-face\s*\{[^}]*\}/);
    expect(fontFaceMatch).not.toBeNull();
    const fontFaceRule = fontFaceMatch[0];
    expect(fontFaceRule).toContain('font-family: "iconfont"');
    expect(fontFaceRule).toMatch(
      /url\("data:application\/x-font-woff2;charset=utf-8;base64,[^"]+"\)\s*format\("woff2"\)/,
    );
    expect(fontFaceRule).not.toMatch(/iconfont\.(eot|woff|ttf|svg)/i);
  });
});
