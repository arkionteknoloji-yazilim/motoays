const fs = require('fs');
const path = require('path');
const ejs = require('ejs');

const viewsDir = path.join(__dirname, '../src/views');

describe('EJS Templates', () => {
  const files = fs.readdirSync(viewsDir).filter(f => f.endsWith('.ejs'));

  files.forEach(file => {
    test(`should compile ${file}`, () => {
      const content = fs.readFileSync(path.join(viewsDir, file), 'utf8');
      try {
        // We just try to compile, not render.
        // Compilation catches syntax errors like unclosed tags.
        ejs.compile(content, { filename: path.join(viewsDir, file) });
      } catch (e) {
        throw new Error(`Failed to compile ${file}: ${e.message}`);
      }
    });
  });
});
