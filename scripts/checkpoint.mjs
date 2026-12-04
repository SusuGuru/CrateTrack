import { execFileSync } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = realpathSync(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
const [argument, label = 'source'] = process.argv.slice(2);
if (!argument || !/^[a-z0-9-]+$/.test(label)) throw new Error('Usage: node scripts/checkpoint.mjs <outside-directory> [label]');
function assertOutside(path) {
  const rel = relative(root, path);
  if (!rel || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep))) throw new Error('Checkpoint directory must be outside the project.');
}
const requested = resolve(argument);
assertOutside(requested);
mkdirSync(requested, { recursive: true });
const destination = realpathSync(requested);
assertOutside(destination);
const stamp = new Date().toISOString().replaceAll(':', '').replace('.', '-').replace('T', '-').replace('Z', '');
const archive = join(destination, 'CrateTrack-' + stamp + '-' + label + '.zip');
const output = execFileSync('git', ['-c', 'core.quotepath=false', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' });
const excluded = /(^|\/)(node_modules|\.next|dist|\.local|\.npm-cache|\.git)(\/|$)|(^|\/)\.env($|\.(?!example$))|\.zip$/;
const files = [...new Set(output.split('\0'))].filter(name => name && !excluded.test(name) && existsSync(join(root, name))).sort();
if (!files.includes('package.json') || !files.includes('docs/IMPLEMENTATION_STATUS.md')) throw new Error('Incomplete checkpoint source inventory.');
const scratch = join(root, '.local');
mkdirSync(scratch, { recursive: true });
const list = join(scratch, 'checkpoint-' + stamp + '.txt');
writeFileSync(list, files.join('\n') + '\n', { flag: 'wx' });
closeSync(openSync(archive, 'wx'));
const tar = process.platform === 'win32' ? 'tar.exe' : 'bsdtar';
execFileSync(tar, ['-a', '-cf', archive, '-T', list], { cwd: root, stdio: 'inherit' });
const contents = execFileSync(tar, ['-tf', archive], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean).sort();
if (JSON.stringify(contents) !== JSON.stringify(files)) throw new Error('Archive inventory does not match the source list.');
console.log(archive + ' (' + files.length + ' verified entries)');
