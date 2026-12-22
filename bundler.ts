import entryPoints from './entrypoints';

const entrypoints = await entryPoints();

const result = await Bun.build({
  entrypoints: entrypoints,
  outdir: './github-repo-size-extension',
  minify: true,
});

if (!result.success)
  throw new AggregateError(result.logs, 'Extension build failed');

const output = './github-repo-size-extension';
await Bun.write(output + '/LICENSE', Bun.file('LICENSE'));
const notices = [];
for (const file of [
  'astro/LICENSE',
  '@catppuccin/tailwindcss/LICENSE',
  '@astrojs/svelte/LICENSE',
  'svelte/LICENSE.md',
  'tailwindcss/LICENSE',
  '@tailwindcss/forms/LICENSE',
]) {
  notices.push(file + '\n' + (await Bun.file('node_modules/' + file).text()));
}
await Bun.write(output + '/THIRD_PARTY_NOTICES.txt', notices.join('\n\n'));
