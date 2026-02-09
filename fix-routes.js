const fs = require('fs');
const path = require('path');

function walk(dir, callback) {
    fs.readdirSync(dir).forEach(f => {
        let dirPath = path.join(dir, f);
        let isDirectory = fs.statSync(dirPath).isDirectory();
        isDirectory ? walk(dirPath, callback) : callback(path.join(dir, f));
    });
};

const apiDir = path.join(process.cwd(), 'src/app/api');
walk(apiDir, (filePath) => {
    if (filePath.endsWith('route.ts')) {
        let content = fs.readFileSync(filePath, 'utf8');
        if (!content.includes('export const dynamic')) {
            console.log(`Updating ${filePath}`);
            fs.writeFileSync(filePath, 'export const dynamic = "force-dynamic";\n' + content);
        }
    }
});
