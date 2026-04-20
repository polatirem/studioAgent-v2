const { renderJamaGraphicalAbstractSvg } = require("./src/render/jama-graphical-abstract-svg");
const artifact = require("./outputs/jama-graphical-abstract.json");

async function main() {
  console.log("Rendering with new engine...");
  const files = await renderJamaGraphicalAbstractSvg(artifact, "./outputs");
  console.log("Output files:", files);
}
main().catch(console.error);
