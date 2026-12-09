const fs = require("fs");
const path = require("path");

// Assembles the static showcase for GitHub Pages into packages/showcase/www.
// The Stencil lazy loaders resolve their entry chunks next to their own module,
// so each Stencil build is copied whole and the bare specifiers resolve through an import map.
// Foundations ships extensionless imports no browser resolves, so it is bundled into one module.

const packagesPath = path.resolve(__dirname, "../../..");
const srcPath = path.resolve(__dirname, "..");
const wwwPath = path.resolve(__dirname, "../../www");

const stencilBuilds = {
  "@lf-widgets/framework": { dir: "framework/dist/esm", entry: "index.js" },
  "@lf-widgets/core": { dir: "core/dist/esm", entry: "lf-core.js" },
  "@lf-widgets/showcase": { dir: "showcase/dist/esm", entry: "lf-showcase.js" },
};

const ensure = (target) => {
  if (!fs.existsSync(target)) {
    console.error(
      `❌ Missing ${path.relative(packagesPath, target)}: run yarn build first.`,
    );
    process.exit(1);
  }
  return target;
};

const copy = (from, to) => {
  fs.cpSync(ensure(from), to, {
    recursive: true,
    filter: (file) => !/\.d\.ts(\.map)?$/.test(file),
  });
};

async function bundleFoundations(imports) {
  const { build } = await import("vite");
  await build({
    build: {
      emptyOutDir: false,
      lib: {
        entry: ensure(path.resolve(packagesPath, "foundations/dist/index.js")),
        fileName: () => "index.js",
        formats: ["es"],
      },
      minify: false,
      outDir: path.resolve(wwwPath, "lib/foundations"),
    },
    configFile: false,
    logLevel: "warn",
    publicDir: false,
  });
  imports["@lf-widgets/foundations"] = "./lib/foundations/index.js";
}

function writeIndex(imports) {
  const entryScript = '<script type="module" src="./scripts/dev.js"></script>';
  const html = fs.readFileSync(path.resolve(srcPath, "index.html"), "utf8");
  if (!html.includes(entryScript)) {
    console.error("❌ index.html no longer loads ./scripts/dev.js.");
    process.exit(1);
  }
  const importMap = `<script type="importmap">${JSON.stringify({ imports })}</script>`;
  fs.writeFileSync(
    path.resolve(wwwPath, "index.html"),
    html.replace(entryScript, `${importMap}\n    ${entryScript}`),
  );
}

async function pages() {
  fs.rmSync(wwwPath, { recursive: true, force: true });

  const imports = {};
  await bundleFoundations(imports);
  for (const [specifier, { dir, entry }] of Object.entries(stencilBuilds)) {
    const name = specifier.split("/")[1];
    copy(path.resolve(packagesPath, dir), path.resolve(wwwPath, "lib", name));
    imports[specifier] = `./lib/${name}/${entry}`;
  }

  copy(
    path.resolve(packagesPath, "assets/assets"),
    path.resolve(wwwPath, "assets"),
  );
  copy(
    path.resolve(srcPath, "scripts/dev.js"),
    path.resolve(wwwPath, "scripts/dev.js"),
  );
  copy(
    path.resolve(srcPath, "favicon.svg"),
    path.resolve(wwwPath, "favicon.svg"),
  );
  writeIndex(imports);

  console.log("✨ Showcase assembled for GitHub Pages in www!");
}

pages();
