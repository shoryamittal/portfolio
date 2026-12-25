// SDK 54's CLI pipes into tar 7. Adapt its single extraction site to tar 8's
// async input API until the CLI adopts it. Fail if the upstream code changes.
const fs = require('node:fs');
const path = require('node:path');
const cli = path.dirname(require.resolve('@expo/cli/package.json'));
const file = path.join(cli,'build/src/utils/npm.js');
const source = fs.readFileSync(file,'utf8');
if(source.includes('async function* relayArchive()')) process.exit(0);
if(require(path.join(cli,'package.json')).version!=='54.0.28')
  throw Error('Review the tar adapter before changing Expo CLI');
const start = source.indexOf('    const transformStream =',source.indexOf('async function extractNpmTarballAsync('));
const end = source.indexOf("    return hash.digest('hex');",start);
if(start<0 || end<start || !source.slice(start,end).includes('_tar().extract'))
  throw Error('Unexpected Expo template code');
fs.writeFileSync(file,source.slice(0,start)+`
    async function* relayArchive(){
        for await (const chunk of stream) {
            hash.update(chunk);
            yield chunk;
        }
    }
    await (0, _tar().extract)({
        input: relayArchive(), cwd, filter,
        onEntry: (0, _createFileTransform.createEntryResolver)(name),
        strip: strip ?? 1
    }, fileList);
`+source.slice(end));
