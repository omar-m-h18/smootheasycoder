/*
 * smootheasycoder — course content (v1.1)
 *
 * Every teaching claim in this file is grounded in the official documentation
 * linked from the same lesson (MDN Web Docs for HTML, CSS & JavaScript,
 * python.org docs for the planned Python track). No API keys, no live model
 * calls, no invented facts. Content uses ~inline code~ and **bold** markers
 * which app.js renders safely.
 */

/* Shared base styles for the JavaScript lessons — the same calm storefront look. */
const JS_BASE_CSS = 'body {\n  font-family: system-ui, sans-serif;\n  line-height: 1.6;\n  color: #1c1917;\n  background-color: #faf8f5;\n  margin: 0;\n  padding: 24px;\n}\n\nbutton {\n  font: inherit;\n  background-color: #4f46e5;\n  color: #ffffff;\n  border: none;\n  padding: 10px 18px;\n  border-radius: 8px;\n  cursor: pointer;\n}\n';

window.SEC_DATA = {
  meta: {
    version: 1,
    storageKey: 'smootheasycoder:v1',
    xpPerLevel: 50
  },

  ranks: [
    { level: 1, title: 'Fresh Boot' },
    { level: 2, title: 'Code Cadet' },
    { level: 3, title: 'Tag Tinkerer' },
    { level: 4, title: 'Style Operator' },
    { level: 5, title: 'Layout Maker' },
    { level: 6, title: 'Storefront Builder' },
    { level: 7, title: 'Interactive Builder' }
  ],

  badges: [
    {
      id: 'first-win',
      title: 'First Win',
      desc: 'Complete your first objective.',
      icon: 'flag'
    },
    {
      id: 'tag-builder',
      title: 'Tag Builder',
      desc: 'Finish all 7 HTML Foundations lessons.',
      icon: 'code'
    },
    {
      id: 'style-sheet',
      title: 'Style Sheet',
      desc: 'Finish all 6 CSS Foundations lessons.',
      icon: 'palette'
    },
    {
      id: 'script-runner',
      title: 'Script Runner',
      desc: 'Finish all 6 JavaScript Foundations lessons.',
      icon: 'terminal'
    },
    {
      id: 'storefront-launched',
      title: 'Storefront Launched',
      desc: 'Complete every step of the e-commerce storefront project.',
      icon: 'store'
    },
    {
      id: 'route-finder',
      title: 'Route Finder',
      desc: 'Take the placement test or pick your own starting point.',
      icon: 'compass'
    }
  ],

  /* Placement test: 6 quick questions, each tied to a doc-linked explanation. */
  placement: {
    questions: [
      {
        id: 'q1',
        prompt: 'Which element is the highest-level heading on a page?',
        options: ['<h1>', '<h6>', '<header>', '<title>'],
        answer: 0,
        explain: '`<h1>` is the highest heading level and `<h6>` is the lowest. `<header>` is a landmark container, not a heading, and `<title>` lives in the document head.',
        doc: {
          title: 'MDN — Heading elements (<h1> to <h6>)',
          url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/Heading_Elements'
        }
      },
      {
        id: 'q2',
        prompt: 'Which attribute holds the destination URL of a link (<a>)?',
        options: ['src', 'href', 'alt', 'class'],
        answer: 1,
        explain: 'An `<a>` element creates a hyperlink when it has an `href` attribute; `href` holds the URL the browser navigates to.',
        doc: {
          title: 'MDN — The Anchor element (<a>)',
          url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/a'
        }
      },
      {
        id: 'q3',
        prompt: 'Which attribute gives an image a text alternative?',
        options: ['href', 'src', 'alt', 'caption'],
        answer: 2,
        explain: '`src` points to the image file; `alt` defines the alternate text description used when the image can\'t be seen.',
        doc: {
          title: 'MDN — The Image element (<img>)',
          url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img'
        }
      },
      {
        id: 'q4',
        prompt: 'Which element creates a bulleted (unordered) list?',
        options: ['<ol>', '<ul>', '<li>', '<dl>'],
        answer: 1,
        explain: '`<ul>` is an unordered list, typically rendered as a bulleted list. `<ol>` is ordered, and `<li>` is the item element used inside both.',
        doc: {
          title: 'MDN — The Unordered List element (<ul>)',
          url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/ul'
        }
      },
      {
        id: 'q5',
        prompt: 'Which CSS property adds space inside an element\'s border?',
        options: ['margin', 'padding', 'gap', 'border-spacing'],
        answer: 1,
        explain: 'Padding is the space inside the border, around the content. Margin is the space outside the border, between the element and its neighbours.',
        doc: {
          title: 'MDN — Introduction to the CSS box model',
          url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Box_model/Introduction'
        }
      },
      {
        id: 'q6',
        prompt: 'Which display value turns an element into a flex container?',
        options: ['block', 'inline', 'flex', 'center'],
        answer: 2,
        explain: 'Setting `display: flex` on a container makes its direct children flex items and turns on flexbox layout.',
        doc: {
          title: 'MDN — Basic concepts of flexbox',
          url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Flexible_box_layout/Basic_concepts'
        }
      }
    ],
    /* score-based starting points: 0-2 -> HTML, 3-4 -> CSS, 5-6 -> project */
    bands: [
      {
        max: 2,
        unitId: 'html',
        lessonId: 'html-heading',
        label: 'HTML Foundations',
        blurb: 'A fresh start with page structure. You\'ll build your first heading in under a minute.'
      },
      {
        max: 4,
        unitId: 'css',
        lessonId: 'css-first-rule',
        label: 'CSS Foundations',
        blurb: 'You already know your way around HTML elements, so jump straight into styling.'
      },
      {
        max: 6,
        unitId: 'javascript',
        lessonId: 'js-console',
        label: 'JavaScript Foundations',
        blurb: 'You already know your way around HTML and CSS — start making pages interactive with JavaScript.'
      }
    ]
  },

  /* Shared starter code for the storefront project (the buffer persists across steps). */
  projectBase: {
    html: `<!-- Circuit & Co. storefront — build it step by step -->\n`,
    css: `/* Base styles for the Circuit & Co. storefront */
body {
  font-family: system-ui, sans-serif;
  line-height: 1.6;
  color: #1c1917;
  background-color: #faf8f5;
  margin: 0;
  padding: 24px;
}

img {
  max-width: 100%;
  height: auto;
  border-radius: 8px;
}
`
  },

  units: [
    {
      id: 'html',
      title: 'HTML Foundations',
      icon: 'code',
      blurb: 'Structure a page with real HTML elements — headings, paragraphs, links, images, lists, buttons, and landmarks.',
      lessons: [
        {
          id: 'html-heading',
          title: 'Your first heading',
          win: 'Put your store name on the page as a real heading.',
          learn: [
            'HTML describes the structure and meaning of a page. A heading is written with an opening tag ~<h1>~ and a closing tag ~</h1>~, with the heading text between them.',
            '~<h1>~ is the highest of the six heading elements, ~<h1>~ through ~<h6>~. Use it for the main heading of the page — for our store, the store name.'
          ],
          steps: [
            'In the HTML editor, type an ~<h1>~ element.',
            'Write a store name between the tags — for example ~<h1>Circuit & Co.</h1>~.',
            'Press **Check my work** to see it in the live preview.'
          ],
          hints: [
            'Start with ~<h1>~ and end with ~</h1>~. Your store name goes in between — any name works.',
            'Example: ~<h1>Circuit & Co.</h1>~. The closing tag needs the slash: ~</h1>~.'
          ],
          docs: [
            {
              title: 'MDN — Heading elements (<h1> to <h6>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/Heading_Elements'
            }
          ],
          xp: 10,
          starter: {
            html: '<!-- Write your heading below -->\n',
            css: ''
          },
          solution: {
            html: '<h1>Circuit & Co.</h1>\n',
            css: ''
          },
          checks: [
            { type: 'text', selector: 'h1', desc: 'Add an <h1> element with your store name inside it' }
          ]
        },
        {
          id: 'html-paragraph',
          title: 'Write a description',
          win: 'Add a short description below your heading.',
          learn: [
            'The ~<p>~ element represents a paragraph of text. Browsers show paragraphs as blocks separated by blank space, so you don\'t need extra empty paragraphs to create gaps.'
          ],
          steps: [
            'Keep the ~<h1>~ that is already in the editor.',
            'Add a ~<p>~ element below the heading.',
            'Write one sentence about what the store sells, then check your work.'
          ],
          hints: [
            'A paragraph starts with ~<p>~ and ends with ~</p>~.',
            'Put it after the closing ~</h1>~ tag: ~<p>Desk gadgets for calmer workdays.</p>~.'
          ],
          docs: [
            {
              title: 'MDN — The Paragraph element (<p>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/p'
            }
          ],
          xp: 10,
          starter: {
            html: '<h1>Circuit & Co.</h1>\n',
            css: ''
          },
          solution: {
            html: '<h1>Circuit & Co.</h1>\n<p>Desk gadgets for calmer workdays.</p>\n',
            css: ''
          },
          checks: [
            { type: 'text', selector: 'p', desc: 'Add a <p> paragraph with a sentence about your store' }
          ]
        },
        {
          id: 'html-link',
          title: 'Link to your deals page',
          win: 'Add a clickable link with a real destination.',
          learn: [
            'The ~<a>~ element (anchor) creates a hyperlink when it has an ~href~ attribute. ~href~ holds the destination — the URL the browser goes to when the link is activated.',
            'The text between ~<a>~ and ~</a>~ is what people click, so make it describe where the link goes.'
          ],
          steps: [
            'Add an ~<a>~ element below the paragraph.',
            'Set its ~href~ attribute to ~https://example.com~ (or any URL).',
            'Write the link text between the tags, for example ~Deals~.',
            'Check your work — then hover the link in the preview.'
          ],
          hints: [
            'Attributes go inside the opening tag: ~<a href="https://example.com">Deals</a>~.',
            'Without an ~href~, an ~<a>~ element is just text — ~href~ is what makes it a link.'
          ],
          docs: [
            {
              title: 'MDN — The Anchor element (<a>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/a'
            },
            {
              title: 'MDN — Creating links',
              url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content/Creating_links'
            }
          ],
          xp: 10,
          starter: {
            html: '<h1>Circuit & Co.</h1>\n<p>Desk gadgets for calmer workdays.</p>\n',
            css: ''
          },
          solution: {
            html: '<h1>Circuit & Co.</h1>\n<p>Desk gadgets for calmer workdays.</p>\n<a href="https://example.com">Deals</a>\n',
            css: ''
          },
          checks: [
            { type: 'attr', selector: 'a', attr: 'href', desc: 'Give your <a> element an href attribute with a URL' },
            { type: 'text', selector: 'a', desc: 'Write link text between <a> and </a>' }
          ]
        },
        {
          id: 'html-image',
          title: 'Show a product photo',
          win: 'Put a real image on the page — with a text alternative.',
          learn: [
            '~<img>~ embeds an image into the page. Its ~src~ attribute is the URL or path to the image file.',
            'The ~alt~ attribute provides a text alternative that describes the image when it can\'t be displayed — for example, for people using screen readers. Keep it short and descriptive.',
            '~<img>~ has no closing tag.'
          ],
          steps: [
            'Add an ~<img>~ element below the paragraph.',
            'Set ~src~ to ~assets/products/headphones.svg~ (or ~keyboard.svg~ / ~lamp.svg~).',
            'Set ~alt~ to a short description like ~Wireless headphones~.',
            'Check your work.'
          ],
          hints: [
            'The whole tag looks like: ~<img src="assets/products/headphones.svg" alt="Wireless headphones">~.',
            'Both attributes go inside the same opening ~<img>~ tag. No closing ~</img>~ is needed.'
          ],
          docs: [
            {
              title: 'MDN — The Image element (<img>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img'
            }
          ],
          xp: 10,
          starter: {
            html: '<h1>Circuit & Co.</h1>\n<p>Desk gadgets for calmer workdays.</p>\n<!-- Add your product image below -->\n',
            css: ''
          },
          solution: {
            html: '<h1>Circuit & Co.</h1>\n<p>Desk gadgets for calmer workdays.</p>\n<img src="assets/products/headphones.svg" alt="Wireless headphones">\n',
            css: ''
          },
          checks: [
            { type: 'attr', selector: 'img', attr: 'src', desc: 'Add an <img> with a src attribute pointing to the image file' },
            { type: 'attr', selector: 'img', attr: 'alt', desc: 'Add an alt attribute describing the image' },
            { type: 'imagesLoaded', selector: 'img[src]', desc: 'Use an image path that loads in the preview — try assets/products/headphones.svg' }
          ]
        },
        {
          id: 'html-list',
          title: 'List the top three products',
          win: 'Turn three product names into a real bulleted list.',
          learn: [
            '~<ul>~ marks up an unordered list — a group of items where order doesn\'t matter — which browsers typically render with bullets.',
            'Each item is an ~<li>~ (list item) element. ~<li>~ elements are the only children a ~<ul>~ should contain.'
          ],
          steps: [
            'Add a ~<ul>~ element below the paragraph.',
            'Put three ~<li>~ elements inside it — one per product.',
            'Write a product name inside each item, then check your work.'
          ],
          hints: [
            'Structure: one ~<ul>~ on the outside and three ~<li>…</li>~ items on the inside.',
            'Example: ~<ul><li>Headphones</li><li>Keyboard</li><li>Desk lamp</li></ul>~.'
          ],
          docs: [
            {
              title: 'MDN — The Unordered List element (<ul>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/ul'
            },
            {
              title: 'MDN — The List Item element (<li>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/li'
            }
          ],
          xp: 10,
          starter: {
            html: '<h1>Circuit & Co.</h1>\n<p>Desk gadgets for calmer workdays.</p>\n<!-- Start your list below -->\n',
            css: ''
          },
          solution: {
            html: '<h1>Circuit & Co.</h1>\n<p>Desk gadgets for calmer workdays.</p>\n<ul>\n  <li>Pulse Headphones</li>\n  <li>Click Keyboard</li>\n  <li>Glow Desk Lamp</li>\n</ul>\n',
            css: ''
          },
          checks: [
            { type: 'count', selector: 'ul > li', min: 3, desc: 'Put at least three <li> items inside one <ul> element' }
          ]
        },
        {
          id: 'html-button',
          title: 'Create an Add to cart button',
          win: 'Create a real button element with a clear label.',
          learn: [
            'The ~<button>~ element is an interactive control that people can activate with a mouse, keyboard, touch, or assistive technology.',
            'Its label goes between the opening and closing tags and tells the user what it does — make it specific, like ~Add to cart~. Activating a button can perform an action, such as submitting a form or opening a dialog; you\'ll learn actions later.'
          ],
          steps: [
            'Add a ~<button>~ element below the list.',
            'Give it a clear text label such as ~Add to cart~.',
            'Check your work.'
          ],
          hints: [
            'Example: ~<button>Add to cart</button>~.',
            'Write the label between the tags — the text is what people click.'
          ],
          docs: [
            {
              title: 'MDN — The Button element (<button>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/button'
            }
          ],
          xp: 10,
          starter: {
            html: '<h1>Circuit & Co.</h1>\n<p>Desk gadgets for calmer workdays.</p>\n<ul>\n  <li>Pulse Headphones</li>\n  <li>Click Keyboard</li>\n  <li>Glow Desk Lamp</li>\n</ul>\n',
            css: ''
          },
          solution: {
            html: '<h1>Circuit & Co.</h1>\n<p>Desk gadgets for calmer workdays.</p>\n<ul>\n  <li>Pulse Headphones</li>\n  <li>Click Keyboard</li>\n  <li>Glow Desk Lamp</li>\n</ul>\n<button>Add to cart</button>\n',
            css: ''
          },
          checks: [
            { type: 'text', selector: 'button', desc: 'Add a <button> element with a clear text label such as “Add to cart”' }
          ]
        },
        {
          id: 'html-landmarks',
          title: 'Wrap the page in landmarks',
          win: 'Give your page real structure with header, nav, main, and footer.',
          learn: [
            'Landmark elements name the regions of a page so browsers, search engines, and assistive technology can understand and navigate it.',
            '~<header>~ holds introductory content, like the page title and navigation. ~<nav>~ holds navigation links. ~<main>~ holds the page\'s dominant content. ~<footer>~ holds closing content such as copyright information.'
          ],
          steps: [
            'Wrap the heading and the ~<nav>~ in a ~<header>~ element.',
            'Wrap the store description paragraph in a ~<main>~ element.',
            'Wrap the copyright paragraph in a ~<footer>~ element.',
            'Check your work.'
          ],
          hints: [
            'Put ~<header>~ before the ~<h1>~ and close it with ~</header>~ after the ~</nav>~.',
            'The description ~<p>~ goes inside ~<main>…</main>~, and the copyright ~<p>~ goes inside ~<footer>…</footer>~.'
          ],
          docs: [
            {
              title: 'MDN — The Header element (<header>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/header'
            },
            {
              title: 'MDN — The Navigation element (<nav>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/nav'
            },
            {
              title: 'MDN — The Main element (<main>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/main'
            },
            {
              title: 'MDN — The Footer element (<footer>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/footer'
            }
          ],
          xp: 10,
          starter: {
            html: '<h1>Circuit & Co.</h1>\n<nav>\n  <a href="https://example.com">Shop</a>\n  <a href="https://example.com">Deals</a>\n</nav>\n<p>Desk gadgets for calmer workdays.</p>\n<p>© 2026 Circuit & Co.</p>\n',
            css: ''
          },
          solution: {
            html: '<header>\n  <h1>Circuit & Co.</h1>\n  <nav>\n    <a href="https://example.com">Shop</a>\n    <a href="https://example.com">Deals</a>\n  </nav>\n</header>\n<main>\n  <p>Desk gadgets for calmer workdays.</p>\n</main>\n<footer>\n  <p>© 2026 Circuit & Co.</p>\n</footer>\n',
            css: ''
          },
          checks: [
            { type: 'exists', selector: 'header h1', desc: 'Put the <h1> heading inside a <header> element' },
            { type: 'exists', selector: 'header nav', desc: 'Put the <nav> inside the <header> element' },
            { type: 'exists', selector: 'main p', desc: 'Put the store description paragraph inside a <main> element' },
            { type: 'exists', selector: 'footer p', desc: 'Put the small-print paragraph inside a <footer> element' }
          ]
        }
      ]
    },

    {
      id: 'css',
      title: 'CSS Foundations',
      icon: 'palette',
      blurb: 'Style your pages: color, classes, the box model, typography, flexbox, and hover states.',
      lessons: [
        {
          id: 'css-first-rule',
          title: 'Your first CSS rule',
          win: 'Write a CSS rule that changes the heading\'s color.',
          defaultTab: 'css',
          learn: [
            'CSS styles HTML. A CSS rule has two parts: a selector that chooses which elements to style, and a declaration block in braces ~{ }~.',
            'Inside the braces each declaration is a property, a colon, a value, and a semicolon — for example ~color: #4f46e5;~. A type selector targets every element of that type: ~h1~ targets your heading.'
          ],
          steps: [
            'In the CSS editor, write a rule whose selector is ~h1~.',
            'Add a ~color~ declaration and pick a color — a name like ~crimson~ or a hex code like ~#4f46e5~.',
            'End the declaration with a semicolon, then check your work.'
          ],
          hints: [
            'Type the selector first, then braces: ~h1 { }~.',
            'Inside the braces add ~color: #4f46e5;~ (or any color). The semicolon ends the declaration.'
          ],
          docs: [
            {
              title: 'MDN — CSS syntax',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Syntax/Introduction'
            },
            {
              title: 'MDN — Basic CSS selectors',
              url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics/Basic_selectors'
            },
            {
              title: 'MDN — color',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/color'
            }
          ],
          xp: 10,
          starter: {
            html: '<h1>Circuit & Co.</h1>\n<p>Desk gadgets for calmer workdays.</p>\n',
            css: '/* Write your first CSS rule below */\n'
          },
          solution: {
            html: '<h1>Circuit & Co.</h1>\n<p>Desk gadgets for calmer workdays.</p>\n',
            css: 'h1 {\n  color: #4f46e5;\n}\n'
          },
          checks: [
            { type: 'cssRule', selector: 'h1', property: 'color', desc: 'Write an h1 rule with a color declaration' }
          ]
        },
        {
          id: 'css-class',
          title: 'Target elements with a class',
          win: 'Mark a paragraph with a class and style it with a class selector.',
          learn: [
            'The ~class~ attribute is a space-separated list of class names you give an element. In CSS, a class selector is a period followed by the class name, like ~.highlight~, and it matches every element with that class.',
            'Many elements can share one class, and class names are case-sensitive.'
          ],
          steps: [
            'In the HTML editor, add ~class="highlight"~ to the ~<p>~ element (inside the opening ~<p ...>~ tag).',
            'In the CSS editor, write a ~.highlight~ rule with a ~background-color~ declaration.',
            'Check your work — the paragraph should light up.'
          ],
          hints: [
            'The attribute goes inside the opening tag: ~<p class="highlight">…</p>~.',
            'In CSS: ~.highlight { background-color: #fef08a; }~ — notice the dot before the class name.'
          ],
          docs: [
            {
              title: 'MDN — The class attribute',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/class'
            },
            {
              title: 'MDN — Class selectors',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/Class_selectors'
            },
            {
              title: 'MDN — background-color',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/background-color'
            }
          ],
          xp: 10,
          starter: {
            html: '<h1>Circuit & Co.</h1>\n<p>Fast shipping on every order.</p>\n',
            css: 'h1 {\n  color: #4f46e5;\n}\n'
          },
          solution: {
            html: '<h1>Circuit & Co.</h1>\n<p class="highlight">Fast shipping on every order.</p>\n',
            css: 'h1 {\n  color: #4f46e5;\n}\n\n.highlight {\n  background-color: #fef08a;\n}\n'
          },
          checks: [
            { type: 'exists', selector: '.highlight', desc: 'Add class="highlight" to the <p> element' },
            { type: 'cssRule', selector: '.highlight', property: 'background-color', desc: 'Write a .highlight rule with a background-color declaration' },
            { type: 'cssComputed', selector: '.highlight', property: 'background-color', notEquals: 'rgba(0, 0, 0, 0)', desc: 'Make the .highlight background-color visible in the preview' }
          ]
        },
        {
          id: 'css-box',
          title: 'Build a product card with the box model',
          win: 'Style a card with padding, a border, rounded corners, and some breathing room.',
          defaultTab: 'css',
          learn: [
            'Every element is a box made of layers: the content, then ~padding~ (space inside the border), the ~border~, then ~margin~ (space outside the border).',
            'Padding clears space between the content and the border; margin clears space between the border and neighbouring elements. ~border-radius~ rounds the corners of the box.'
          ],
          steps: [
            'Write a ~.card~ rule in the CSS editor.',
            'Add ~padding: 16px;~ to put space inside the card.',
            'Add a border, for example ~border: 1px solid #d6d3d1;~.',
            'Round the corners with ~border-radius: 12px;~.',
            'Add ~margin: 16px;~ for space outside the card, then check.'
          ],
          hints: [
            'Start the rule like this: ~.card { padding: 16px; }~ and add the other declarations inside the same braces.',
            'Full example: ~.card { padding: 16px; border: 1px solid #d6d3d1; border-radius: 12px; margin: 16px; }~.'
          ],
          docs: [
            {
              title: 'MDN — Introduction to the CSS box model',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Box_model/Introduction'
            },
            {
              title: 'MDN — padding',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/padding'
            },
            {
              title: 'MDN — border',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/border'
            },
            {
              title: 'MDN — border-radius',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/border-radius'
            },
            {
              title: 'MDN — margin',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/margin'
            }
          ],
          xp: 10,
          starter: {
            html: '<div class="card">\n  <h2>Desk Lamp</h2>\n  <p>$29</p>\n</div>\n',
            css: '/* Style the .card below */\n'
          },
          solution: {
            html: '<div class="card">\n  <h2>Desk Lamp</h2>\n  <p>$29</p>\n</div>\n',
            css: '.card {\n  padding: 16px;\n  border: 1px solid #d6d3d1;\n  border-radius: 12px;\n  margin: 16px;\n}\n'
          },
          checks: [
            { type: 'cssRule', selector: '.card', property: 'padding', desc: 'Add padding inside the .card rule' },
            { type: 'cssRule', selector: '.card', property: 'border', desc: 'Give .card a border, like border: 1px solid #d6d3d1;' },
            { type: 'cssRule', selector: '.card', property: 'border-radius', desc: 'Round the corners with border-radius on .card' },
            { type: 'cssRule', selector: '.card', property: 'margin', desc: 'Add margin outside .card for breathing room' }
          ]
        },
        {
          id: 'css-typography',
          title: 'Set type that\'s easy to read',
          win: 'Choose a font stack, a comfortable size, and generous line spacing.',
          defaultTab: 'css',
          learn: [
            '~font-family~ takes a prioritized list of fonts, called a font stack: the browser uses the first font it has available, so end the list with a generic family like ~sans-serif~.',
            '~font-size~ sets the size of the text; ~rem~ is relative to the root element\'s font size. ~line-height~ sets the height of a line of text — a unitless number like ~1.6~ is multiplied by the element\'s font size, which makes paragraphs easier to read.'
          ],
          steps: [
            'Write a ~body~ rule with ~font-family: system-ui, sans-serif;~.',
            'Add ~line-height: 1.6;~ to the same ~body~ rule.',
            'Write a ~p~ rule with ~font-size: 18px;~ (or another comfortable size).',
            'Check your work.'
          ],
          hints: [
            'First rule: ~body { font-family: system-ui, sans-serif; line-height: 1.6; }~.',
            'Then a separate rule: ~p { font-size: 18px; }~.'
          ],
          docs: [
            {
              title: 'MDN — font-family',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/font-family'
            },
            {
              title: 'MDN — font-size',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/font-size'
            },
            {
              title: 'MDN — line-height',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/line-height'
            }
          ],
          xp: 10,
          starter: {
            html: '<h1>Circuit & Co.</h1>\n<p>Desk gadgets for calmer workdays.</p>\n',
            css: '/* Set your type styles below */\n'
          },
          solution: {
            html: '<h1>Circuit & Co.</h1>\n<p>Desk gadgets for calmer workdays.</p>\n',
            css: 'body {\n  font-family: system-ui, sans-serif;\n  line-height: 1.6;\n}\n\np {\n  font-size: 18px;\n}\n'
          },
          checks: [
            { type: 'cssRule', selector: 'body', property: 'font-family', desc: 'Give the body rule a font-family font stack' },
            { type: 'cssRule', selector: 'body', property: 'line-height', desc: 'Add a line-height declaration to the body rule' },
            { type: 'cssRule', selector: 'p', property: 'font-size', desc: 'Give p a font-size declaration' }
          ]
        },
        {
          id: 'css-flex',
          title: 'Lay out a row with flexbox',
          win: 'Turn a stack of cards into a flexible row with even gaps.',
          defaultTab: 'css',
          learn: [
            'Flexbox lays out items in one dimension — a row or a column. Give a container ~display: flex~ and its direct children become flex items arranged in a row.',
            '~gap~ sets the space between items. ~justify-content~ aligns items along the main axis (horizontally for a row), and ~align-items~ aligns them along the cross axis (vertically for a row).'
          ],
          steps: [
            'Write a ~.product-grid~ rule in the CSS editor.',
            'Set ~display: flex;~ to put the cards in a row.',
            'Add ~gap: 16px;~ to space the cards apart.',
            'Add ~justify-content: center;~ (or try ~space-between~) and check.'
          ],
          hints: [
            'Put the layout on the container, not the cards: ~.product-grid { display: flex; gap: 16px; justify-content: center; }~.',
            'The cards already have padding and a border. Leave the ~.product-card~ rule alone unless you want to experiment.'
          ],
          docs: [
            {
              title: 'MDN — Basic concepts of flexbox',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Flexible_box_layout/Basic_concepts'
            },
            {
              title: 'MDN — display',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/display'
            },
            {
              title: 'MDN — gap',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/gap'
            },
            {
              title: 'MDN — justify-content',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/justify-content'
            },
            {
              title: 'MDN — align-items',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/align-items'
            }
          ],
          xp: 10,
          starter: {
            html: '<div class="product-grid">\n  <div class="product-card">Headphones</div>\n  <div class="product-card">Keyboard</div>\n  <div class="product-card">Desk lamp</div>\n</div>\n',
            css: '.product-card {\n  padding: 12px;\n  border: 1px solid #d6d3d1;\n  border-radius: 8px;\n}\n'
          },
          solution: {
            html: '<div class="product-grid">\n  <div class="product-card">Headphones</div>\n  <div class="product-card">Keyboard</div>\n  <div class="product-card">Desk lamp</div>\n</div>\n',
            css: '.product-card {\n  padding: 12px;\n  border: 1px solid #d6d3d1;\n  border-radius: 8px;\n}\n\n.product-grid {\n  display: flex;\n  gap: 16px;\n  justify-content: center;\n}\n'
          },
          checks: [
            { type: 'cssComputed', selector: '.product-grid', property: 'display', equals: 'flex', desc: 'Set display: flex on .product-grid' },
            { type: 'cssRule', selector: '.product-grid', property: 'gap', desc: 'Add gap to .product-grid to space the cards' },
            { type: 'cssRule', selector: '.product-grid', property: 'justify-content', desc: 'Align the row with justify-content on .product-grid' }
          ]
        },
        {
          id: 'css-hover',
          title: 'Give the button a hover state',
          win: 'Make the button visibly react when a pointer moves over it.',
          defaultTab: 'css',
          learn: [
            'A pseudo-class matches elements in a particular state. ~:hover~ matches while the user\'s pointing device is over the element.',
            'Attach it right after a selector, like ~.btn:hover~, and the declarations inside apply only in that state — a common way to give buttons and links interactive feedback.'
          ],
          steps: [
            'Write a ~.btn:hover~ rule below the existing ~.btn~ rule.',
            'Add a ~background-color~ declaration that differs from the resting color.',
            'Check your work, then move the pointer over the button in the preview.'
          ],
          hints: [
            'Selector first: ~.btn:hover { }~, then your ~background-color~ declaration inside.',
            'Example: ~.btn:hover { background-color: #4338ca; }~ — darker than the resting indigo.',
            'Bonus: add ~transition: background-color 150ms ease;~ to the ~.btn~ rule for a smooth change.'
          ],
          docs: [
            {
              title: 'MDN — :hover',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:hover'
            },
            {
              title: 'MDN — background-color',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/background-color'
            }
          ],
          xp: 10,
          starter: {
            html: '<button class="btn">Add to cart</button>\n',
            css: '.btn {\n  background-color: #4f46e5;\n  color: #ffffff;\n  border: none;\n  padding: 10px 18px;\n  border-radius: 8px;\n  font-size: 16px;\n}\n'
          },
          solution: {
            html: '<button class="btn">Add to cart</button>\n',
            css: '.btn {\n  background-color: #4f46e5;\n  color: #ffffff;\n  border: none;\n  padding: 10px 18px;\n  border-radius: 8px;\n  font-size: 16px;\n}\n\n.btn:hover {\n  background-color: #4338ca;\n}\n'
          },
          checks: [
            { type: 'cssRule', selector: '.btn:hover', property: 'background-color', desc: 'Write a .btn:hover rule with a background-color declaration' }
          ]
        }
      ]
    },

    {
      id: 'javascript',
      title: 'JavaScript Foundations',
      icon: 'terminal',
      blurb: 'Make pages interactive — log values, build messages with template literals, write functions, and update the page in response to clicks.',
      lessons: [
        {
          id: 'js-console',
          title: 'Log your first message',
          win: 'Store the store name in a constant and print it in the console.',
          defaultTab: 'js',
          js: true,
          learn: [
            'JavaScript is the programming language of the web. It runs in the browser and can react to what you do and change what is on the page. Try it in the **JS** tab — the Console under the preview shows values your code logs.',
            'A variable is a named container for a value. ~const~ declares a variable that can\'t be reassigned. ~console.log()~ prints its argument to the browser console so you can inspect it.'
          ],
          steps: [
            'Open the **JS** tab.',
            'Declare a constant named ~storeName~ and set it to the text ~"Circuit & Co."~.',
            'Print it with ~console.log(storeName)~.',
            'Press **Check my work** and watch the Console panel.'
          ],
          hints: [
            'Declare it on one line: ~const storeName = "Circuit & Co.";~ — text values go inside quotes.',
            'Pass the variable itself, without quotes: ~console.log(storeName);~.'
          ],
          docs: [
            {
              title: 'MDN — console: log() static method',
              url: 'https://developer.mozilla.org/en-US/docs/Web/API/console/log_static'
            },
            {
              title: 'MDN — const',
              url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/const'
            },
            {
              title: 'MDN — Storing the information you need — Variables',
              url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Variables'
            }
          ],
          xp: 10,
          starter: {
            html: '<h1>Circuit & Co.</h1>\n',
            css: JS_BASE_CSS,
            js: '// Store the store name in a constant, then log it.\n'
          },
          solution: {
            html: '<h1>Circuit & Co.</h1>\n',
            css: JS_BASE_CSS,
            js: 'const storeName = "Circuit & Co.";\nconsole.log(storeName);\n'
          },
          checks: [
            { type: 'source', contains: ['const ', 'console.log('], desc: 'Declare a constant and print it with console.log()' },
            { type: 'output', contains: 'Circuit & Co.', desc: 'Log a value that contains "Circuit & Co."' }
          ]
        },
        {
          id: 'js-template',
          title: 'Build a message with a template literal',
          win: 'Print a product name and its price in one sentence using a template literal.',
          defaultTab: 'js',
          js: true,
          learn: [
            'A template literal is a string written between backticks (~\\`${...}\\`~) instead of quotes. Any expression inside a ~${...}~ placeholder is evaluated and inserted into the text.',
            'Template literals make it easy to combine variables into readable sentences.'
          ],
          steps: [
            'Keep the ~product~ and ~price~ constants that are already in the JS editor.',
            'Use ~console.log~ with a template literal to print a sentence like ~Desk Lamp costs $24~.',
            'Check your work — the Console should show ~Desk Lamp costs $24~.'
          ],
          hints: [
            'Backticks are usually above Tab on the keyboard — they are not single quotes. The placeholder is a dollar sign followed by braces: ~${product}~.',
            'Example: ~console.log(\\`${product} costs $${price}\\`);~.'
          ],
          docs: [
            {
              title: 'MDN — Template literals (Template strings)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals'
            },
            {
              title: 'MDN — String',
              url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String'
            }
          ],
          xp: 10,
          starter: {
            html: '<h1>Circuit & Co.</h1>\n',
            css: JS_BASE_CSS,
            js: 'const product = "Desk Lamp";\nconst price = 24;\n\n// Log a sentence with a template literal.\n'
          },
          solution: {
            html: '<h1>Circuit & Co.</h1>\n',
            css: JS_BASE_CSS,
            js: 'const product = "Desk Lamp";\nconst price = 24;\nconsole.log(`\u0024{product} costs \u0024${price}`);\n'
          },
          checks: [
            { type: 'source', contains: ['`', '${'], desc: 'Use a template literal with a ${...} placeholder' },
            { type: 'output', contains: 'Desk Lamp costs $24', desc: 'Log the sentence "Desk Lamp costs $24"' }
          ]
        },
        {
          id: 'js-functions',
          title: 'Write and call a function',
          win: 'Write a function that formats a price, then call it for two amounts.',
          defaultTab: 'js',
          js: true,
          learn: [
            'A function is a reusable block of code. Define it with ~function~, a name, parameters in parentheses, and a body in braces. The ~return~ statement sends a value back to wherever the function was called.',
            'Call the function by writing its name followed by parentheses with the input inside — for example ~formatPrice(24)~.'
          ],
          steps: [
            'Define ~function formatPrice(amount)~ that returns the amount with a dollar sign in front.',
            'Log ~formatPrice(24)~ and ~formatPrice(36)~ with ~console.log~.',
            'Check your work — the Console should show ~$24~ then ~$36~.'
          ],
          hints: [
            'Define it: ~function formatPrice(amount) { return "$" + amount; }~ — the ~+~ operator joins text and a number into a string.',
            'Then log two calls: ~console.log(formatPrice(24));~ and ~console.log(formatPrice(36));~.'
          ],
          docs: [
            {
              title: 'MDN — Functions',
              url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Functions'
            },
            {
              title: 'MDN — return',
              url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/return'
            },
            {
              title: 'MDN — Addition (+)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Addition'
            }
          ],
          xp: 10,
          starter: {
            html: '<h1>Circuit & Co.</h1>\n',
            css: JS_BASE_CSS,
            js: '// Write formatPrice(amount), then call it for 24 and 36.\n'
          },
          solution: {
            html: '<h1>Circuit & Co.</h1>\n',
            css: JS_BASE_CSS,
            js: 'function formatPrice(amount) {\n  return "$" + amount;\n}\n\nconsole.log(formatPrice(24));\nconsole.log(formatPrice(36));\n'
          },
          checks: [
            { type: 'source', contains: ['function ', 'return '], desc: 'Define a function that uses return' },
            { type: 'output', contains: '$24', desc: 'Call the function for 24 and log the result ($24)' },
            { type: 'output', contains: '$36', desc: 'Call the function for 36 and log the result ($36)' }
          ]
        },
        {
          id: 'js-dom-text',
          title: 'Change text with the DOM',
          win: 'Select the headline with JavaScript and change its text to announce a sale.',
          defaultTab: 'js',
          js: true,
          learn: [
            'The DOM (Document Object Model) is the browser\'s live representation of the page as connected objects. JavaScript can read and change those objects to update what people see.',
            '~document.querySelector()~ returns the first element that matches a CSS selector. An element\'s ~textContent~ holds its text; assigning to it changes the text on the page.'
          ],
          steps: [
            'Select the headline: ~const headline = document.querySelector("#headline");~.',
            'Set its ~textContent~ to ~"Circuit & Co. — Summer Sale"~.',
            'Check your work — the preview heading should update while the page is open.'
          ],
          hints: [
            '~#headline~ targets the element with ~id="headline"~ — the same selector syntax as CSS.',
            'Set the text: ~headline.textContent = "Circuit & Co. — Summer Sale";~.'
          ],
          docs: [
            {
              title: 'MDN — Document Object Model (DOM)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/API/Document_Object_Model/Introduction'
            },
            {
              title: 'MDN — Document: querySelector() method',
              url: 'https://developer.mozilla.org/en-US/docs/Web/API/Document/querySelector'
            },
            {
              title: 'MDN — Node: textContent property',
              url: 'https://developer.mozilla.org/en-US/docs/Web/API/Node/textContent'
            }
          ],
          xp: 10,
          starter: {
            html: '<h1 id="headline">Circuit & Co.</h1>\n<p id="tagline">Desk gadgets for calmer workdays.</p>\n',
            css: JS_BASE_CSS,
            js: '// Select the headline and change its text.\n'
          },
          solution: {
            html: '<h1 id="headline">Circuit & Co.</h1>\n<p id="tagline">Desk gadgets for calmer workdays.</p>\n',
            css: JS_BASE_CSS,
            js: 'const headline = document.querySelector("#headline");\nheadline.textContent = "Circuit & Co. — Summer Sale";\n'
          },
          checks: [
            { type: 'source', contains: ['querySelector', 'textContent'], desc: 'Use querySelector() and textContent to change the heading' },
            { type: 'domText', selector: '#headline', contains: 'Summer Sale', desc: 'Change the #headline text so it includes "Summer Sale"' }
          ]
        },
        {
          id: 'js-events',
          title: 'React to a click',
          win: 'Make the Add to cart button update the cart status when clicked.',
          defaultTab: 'js',
          js: true,
          learn: [
            'An event is something that happens in the browser — a click, a key press, a page finishing load. ~addEventListener()~ on an element registers a function to run when that event occurs.',
            'Calling ~addEventListener("click", function () { ... })~ on a button runs that function every time the button is clicked.'
          ],
          steps: [
            'Select the button: ~const addBtn = document.querySelector("#add-btn");~.',
            'Add a ~"click"~ listener with ~addEventListener~.',
            'Inside the listener, set the text of ~#status~ to ~"Cart: 1 item"~.',
            'Check your work — the check clicks the button and reads the status text.'
          ],
          hints: [
            'Select both elements first: ~const status = document.querySelector("#status");~.',
            'Wrap the change in a listener: ~addBtn.addEventListener("click", function () { status.textContent = "Cart: 1 item"; });~.'
          ],
          docs: [
            {
              title: 'MDN — Introduction to events',
              url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Events'
            },
            {
              title: 'MDN — EventTarget: addEventListener() method',
              url: 'https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener'
            },
            {
              title: 'MDN — Element: click event',
              url: 'https://developer.mozilla.org/en-US/docs/Web/API/Element/click_event'
            }
          ],
          xp: 10,
          starter: {
            html: '<h1>Circuit & Co.</h1>\n<p id="status">Cart: empty</p>\n<button id="add-btn">Add to cart</button>\n',
            css: JS_BASE_CSS,
            js: '// Make the button update the cart status when it is clicked.\n'
          },
          solution: {
            html: '<h1>Circuit & Co.</h1>\n<p id="status">Cart: empty</p>\n<button id="add-btn">Add to cart</button>\n',
            css: JS_BASE_CSS,
            js: 'const addBtn = document.querySelector("#add-btn");\nconst status = document.querySelector("#status");\n\naddBtn.addEventListener("click", function () {\n  status.textContent = "Cart: 1 item";\n});\n'
          },
          clicks: ['#add-btn'],
          checks: [
            { type: 'source', contains: ['addEventListener'], desc: 'Use addEventListener to handle the click' },
            { type: 'domText', selector: '#status', contains: 'Cart: 1 item', desc: 'When #add-btn is clicked, make #status read "Cart: 1 item"' }
          ]
        },
        {
          id: 'js-array',
          title: 'Render a product list',
          win: 'Turn an array of product names into a real list on the page.',
          defaultTab: 'js',
          js: true,
          learn: [
            'An array is an ordered list of values, written in square brackets: ~["Desk Lamp", "Wireless Keyboard"]~. ~map()~ creates a new array by running a function on each item, and ~join("")~ combines the results into one string.',
            '~innerHTML~ sets the HTML inside an element. Building ~<li>~ items with ~map()~, a template literal, and ~join("")~ gives you a ready-to-insert list.'
          ],
          steps: [
            'Keep the ~products~ array in the JS editor.',
            'Select ~#product-list~ with ~document.querySelector~.',
            'Use ~products.map(...)~ to build an ~<li>~ for each name, ~join("")~ them, and assign the result to the list\'s ~innerHTML~.',
            'Check your work — the preview should list all three products.'
          ],
          hints: [
            'Start with ~const list = document.querySelector("#product-list");~.',
            'Build the items: ~products.map(function (name) { return \\`<li>${name}</li>\\`; }).join("")~.',
            'Assign them: ~list.innerHTML = ...;~.'
          ],
          docs: [
            {
              title: 'MDN — Array.prototype.map()',
              url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/map'
            },
            {
              title: 'MDN — Array.prototype.join()',
              url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/join'
            },
            {
              title: 'MDN — Element: innerHTML property',
              url: 'https://developer.mozilla.org/en-US/docs/Web/API/Element/innerHTML'
            }
          ],
          xp: 10,
          starter: {
            html: '<h1>Circuit & Co.</h1>\n<ul id="product-list"></ul>\n',
            css: JS_BASE_CSS,
            js: 'const products = ["Desk Lamp", "Wireless Keyboard", "Headphones"];\n\n// Render each product as an <li> inside #product-list.\n'
          },
          solution: {
            html: '<h1>Circuit & Co.</h1>\n<ul id="product-list"></ul>\n',
            css: JS_BASE_CSS,
            js: 'const products = ["Desk Lamp", "Wireless Keyboard", "Headphones"];\nconst list = document.querySelector("#product-list");\nlist.innerHTML = products.map(function (name) {\n  return `<li>${name}</li>`;\n}).join("");\n'
          },
          checks: [
            { type: 'source', contains: ['map(', '.join('], desc: 'Use map() and join() to build the list' },
            { type: 'domCount', selector: '#product-list li', min: 3, desc: 'Render all three products as <li> elements inside #product-list' },
            { type: 'domText', selector: '#product-list', contains: 'Desk Lamp', desc: 'Include the product name "Desk Lamp" in the list' },
            { type: 'domText', selector: '#product-list', contains: 'Headphones', desc: 'Include the product name "Headphones" in the list' }
          ]
        }
      ]
    },

    {
      id: 'project',
      title: 'Project: E-commerce storefront',
      icon: 'store',
      project: true,
      blurb: 'Build a real-world e-commerce storefront for Circuit & Co., step by step with HTML and CSS.',
      lessons: [
        {
          id: 'project-header',
          title: 'Build the store header',
          win: 'Give the storefront a header with a store name and two navigation links.',
          learn: [
            'Every storefront starts with a header. A ~<header>~ element holds introductory content — here the store name in an ~<h1>~ and a ~<nav>~ with navigation links.',
            'Each link is an ~<a>~ element with an ~href~ attribute. Link text such as ~Shop~ should describe its destination.'
          ],
          steps: [
            'Add a ~<header>~ element.',
            'Inside it, add an ~<h1>~ with the store name.',
            'Inside the header, add a ~<nav>~ with at least two ~<a href="…">~ links, such as Shop and Deals.',
            'Check your work.'
          ],
          hints: [
            'Order inside the header: ~<h1>~ first, then ~<nav>~ with the two links.',
            'Example: ~<header><h1>Circuit & Co.</h1><nav><a href="#products">Shop</a><a href="https://example.com">Deals</a></nav></header>~.'
          ],
          docs: [
            {
              title: 'MDN — The Header element (<header>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/header'
            },
            {
              title: 'MDN — The Navigation element (<nav>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/nav'
            },
            {
              title: 'MDN — The Anchor element (<a>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/a'
            }
          ],
          xp: 20,
          starter: null,
          solution: {
            html: '<header>\n  <h1>Circuit &amp; Co.</h1>\n  <nav>\n    <a href="#products">Shop</a>\n    <a href="https://example.com">Deals</a>\n  </nav>\n</header>\n',
            css: ''
          },
          checks: [
            { type: 'text', selector: 'header h1', desc: 'Put an <h1> store name inside a <header> element' },
            { type: 'exists', selector: 'header nav', desc: 'Put a <nav> element inside the <header>' },
            { type: 'count', selector: 'header nav a[href]', min: 2, desc: 'Add at least two links with href attributes inside the <nav>' }
          ]
        },
        {
          id: 'project-hero',
          title: 'Add the hero section',
          win: 'Introduce the store with a hero: headline, pitch, and a Shop now button.',
          learn: [
            'A hero is the first section visitors see. ~<section>~ groups related content, and the ~hero~ class gives that section a name CSS can target later.',
            'Put the hero inside ~<main>~, the page\'s dominant content. The store name already uses the page\'s ~<h1>~, so use ~<h2>~ for this section heading.'
          ],
          steps: [
            'Add a ~<main>~ element below the header, containing a ~<section class="hero">~.',
            'Inside the hero, add an ~<h2>~ headline and a ~<p>~ pitch.',
            'Add a ~<button class="btn">Shop now</button>~.',
            'Check your work.'
          ],
          hints: [
            'Structure: ~<main><section class="hero"><h2>…</h2><p>…</p><button class="btn">Shop now</button></section></main>~.',
            'Keep the header you already built above the ~<main>~ element.'
          ],
          docs: [
            {
              title: 'MDN — The Main element (<main>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/main'
            },
            {
              title: 'MDN — The Section element (<section>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/section'
            },
            {
              title: 'MDN — Heading elements (<h1> to <h6>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/Heading_Elements'
            },
            {
              title: 'MDN — The Button element (<button>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/button'
            }
          ],
          xp: 20,
          starter: null,
          solution: {
            html: '<header>\n  <h1>Circuit &amp; Co.</h1>\n  <nav>\n    <a href="#products">Shop</a>\n    <a href="https://example.com">Deals</a>\n  </nav>\n</header>\n<main>\n  <section class="hero">\n    <h2>Desk gadgets for calmer workdays</h2>\n    <p>Simple, useful tech for your desk — shipped fast.</p>\n    <button class="btn">Shop now</button>\n  </section>\n</main>\n',
            css: ''
          },
          checks: [
            { type: 'exists', selector: 'main .hero', desc: 'Put a <section class="hero"> inside a <main> element' },
            { type: 'text', selector: '.hero h2', desc: 'Add an <h2> headline inside the hero' },
            { type: 'text', selector: '.hero p', desc: 'Add a <p> pitch inside the hero' },
            { type: 'text', selector: '.hero button', desc: 'Add a <button> with a label like “Shop now” inside the hero' }
          ]
        },
        {
          id: 'project-one-card',
          title: 'Build your first product card',
          win: 'Create one reusable product card with an image, name, price, and button.',
          learn: [
            'Product cards repeat, so build one clean block you can reuse: an ~<img>~ with ~src~ and ~alt~, a product name in ~<h3>~, a price in ~<p class="price">~, and an Add to cart ~<button>~.',
            'The wrapper elements — ~section class="products"~, ~div class="product-grid"~, and ~article class="product-card"~ — give every part a class so CSS can style it. ~<article>~ suits a self-contained piece of content like a product card.'
          ],
          steps: [
            'Below the hero, still inside ~<main>~, add ~<section class="products">~.',
            'Inside it add ~<div class="product-grid">~, and inside that one ~<article class="product-card">~.',
            'Inside the card put: an ~<img src="assets/products/headphones.svg" alt="…">~, an ~<h3>~ product name, ~<p class="price">$79</p>~, and ~<button class="btn">Add to cart</button>~.',
            'Check your work.'
          ],
          hints: [
            'The card lives inside the grid: ~<div class="product-grid"><article class="product-card">…</article></div>~.',
            'Image paths: ~assets/products/headphones.svg~, ~assets/products/keyboard.svg~ or ~assets/products/lamp.svg~.',
            'Full card example: ~<article class="product-card"><img src="assets/products/headphones.svg" alt="Wireless headphones"><h3>Pulse Headphones</h3><p class="price">$79</p><button class="btn">Add to cart</button></article>~.'
          ],
          docs: [
            {
              title: 'MDN — The Image element (<img>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img'
            },
            {
              title: 'MDN — The Article Contents element (<article>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/article'
            },
            {
              title: 'MDN — Heading elements (<h1> to <h6>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/Heading_Elements'
            },
            {
              title: 'MDN — The class attribute',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/class'
            }
          ],
          xp: 20,
          starter: null,
          solution: {
            html: '<header>\n  <h1>Circuit &amp; Co.</h1>\n  <nav>\n    <a href="#products">Shop</a>\n    <a href="https://example.com">Deals</a>\n  </nav>\n</header>\n<main>\n  <section class="hero">\n    <h2>Desk gadgets for calmer workdays</h2>\n    <p>Simple, useful tech for your desk — shipped fast.</p>\n    <button class="btn">Shop now</button>\n  </section>\n  <section id="products" class="products">\n    <div class="product-grid">\n      <article class="product-card">\n        <img src="assets/products/headphones.svg" alt="Wireless headphones">\n        <h3>Pulse Headphones</h3>\n        <p class="price">$79</p>\n        <button class="btn">Add to cart</button>\n      </article>\n    </div>\n  </section>\n</main>\n',
            css: ''
          },
          checks: [
            { type: 'exists', selector: '.products .product-grid', desc: 'Add <section class="products"> inside <main>, with a <div class="product-grid"> inside it' },
            { type: 'count', selector: '.products .product-card', min: 1, desc: 'Add a .product-card element inside the grid' },
            { type: 'allAttr', selector: '.product-card img', attr: 'src', min: 1, desc: 'Put an <img> with a src attribute inside the card' },
            { type: 'allAttr', selector: '.product-card img', attr: 'alt', min: 1, desc: 'Give the card image an alt attribute' },
            { type: 'imagesLoaded', selector: '.product-card img', min: 1, desc: 'Use a product image that loads in the preview' },
            { type: 'text', selector: '.product-card h3', desc: 'Add an <h3> product name inside the card' },
            { type: 'exists', selector: '.product-card .price', desc: 'Add a price in <p class="price"> inside the card' },
            { type: 'text', selector: '.product-card button', desc: 'Add a <button> with a label like “Add to cart” inside the card' }
          ]
        },
        {
          id: 'project-three-cards',
          title: 'Stock the grid with three products',
          win: 'Repeat your product card three times with three different products.',
          learn: [
            'Reusing the same structure and classes for every card keeps the markup consistent and lets one CSS rule style them all.',
            'Repeat the whole ~<article class="product-card">~ block — don\'t just copy the text — and swap in the three product images from ~assets/products/~: ~headphones.svg~, ~keyboard.svg~ and ~lamp.svg~.'
          ],
          steps: [
            'Duplicate your ~<article class="product-card">~ inside ~.product-grid~ until there are three.',
            'Give each card its own image file, ~alt~ text, ~<h3>~ name, price, and Add to cart button.',
            'Keep the same ~.product-card~, ~.price~ and ~.btn~ classes on each.',
            'Check your work.'
          ],
          hints: [
            'Copy the whole ~<article class="product-card">…</article>~ block two more times inside ~.product-grid~.',
            'Change the image file and the product name for each: headphones, keyboard, desk lamp.',
            'Keep every ~<article>~ directly inside ~<div class="product-grid">~.'
          ],
          docs: [
            {
              title: 'MDN — The Image element (<img>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img'
            },
            {
              title: 'MDN — The class attribute',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/class'
            }
          ],
          xp: 20,
          starter: null,
          solution: {
            html: '<header>\n  <h1>Circuit &amp; Co.</h1>\n  <nav>\n    <a href="#products">Shop</a>\n    <a href="https://example.com">Deals</a>\n  </nav>\n</header>\n<main>\n  <section class="hero">\n    <h2>Desk gadgets for calmer workdays</h2>\n    <p>Simple, useful tech for your desk — shipped fast.</p>\n    <button class="btn">Shop now</button>\n  </section>\n  <section id="products" class="products">\n    <div class="product-grid">\n      <article class="product-card">\n        <img src="assets/products/headphones.svg" alt="Wireless headphones">\n        <h3>Pulse Headphones</h3>\n        <p class="price">$79</p>\n        <button class="btn">Add to cart</button>\n      </article>\n      <article class="product-card">\n        <img src="assets/products/keyboard.svg" alt="Compact keyboard">\n        <h3>Click Keyboard</h3>\n        <p class="price">$59</p>\n        <button class="btn">Add to cart</button>\n      </article>\n      <article class="product-card">\n        <img src="assets/products/lamp.svg" alt="Desk lamp">\n        <h3>Glow Desk Lamp</h3>\n        <p class="price">$29</p>\n        <button class="btn">Add to cart</button>\n      </article>\n    </div>\n  </section>\n</main>\n',
            css: ''
          },
          checks: [
            { type: 'count', selector: '.product-grid > .product-card', min: 3, desc: 'Put at least three .product-card elements directly inside .product-grid' },
            { type: 'allAttr', selector: '.product-card img', attr: 'src', min: 3, desc: 'Give each product card an <img> with a src attribute' },
            { type: 'allAttr', selector: '.product-card img', attr: 'alt', min: 3, desc: 'Give every product image an alt description' },
            { type: 'imagesLoaded', selector: '.product-card img', min: 3, desc: 'Make sure all three product images load in the preview' },
            { type: 'count', selector: '.product-card h3', min: 3, desc: 'Give each card an <h3> product name' },
            { type: 'count', selector: '.product-card .price', min: 3, desc: 'Give each card a <p class="price"> price' },
            { type: 'count', selector: '.product-card button', min: 3, desc: 'Give each card an Add to cart button' }
          ]
        },
        {
          id: 'project-style',
          title: 'Style the grid and cards',
          win: 'Lay the cards out side by side and give the storefront a polished look.',
          defaultTab: 'css',
          learn: [
            'Now apply your CSS skills. ~display: flex~ on ~.product-grid~ puts the cards in a row, ~gap~ spaces them, and ~flex-wrap: wrap~ lets them flow onto a new line when the screen is too narrow.',
            'On ~.product-card~, use ~padding~, ~border~ and ~border-radius~ so each product reads as a tidy card. Style the rest however you like.'
          ],
          steps: [
            'Write a ~.product-grid~ rule with ~display: flex;~, ~gap: 16px;~ and ~flex-wrap: wrap;~.',
            'Write a ~.product-card~ rule with ~padding~, a ~border~ and a ~border-radius~.',
            'Optional: style ~.price~, ~.btn~ and headings to make it yours.',
            'Check your work.'
          ],
          hints: [
            'Grid rule: ~.product-grid { display: flex; flex-wrap: wrap; gap: 16px; }~.',
            'Card rule: ~.product-card { padding: 16px; border: 1px solid #d6d3d1; border-radius: 12px; background-color: #ffffff; }~ — tweak colors and spacing freely.'
          ],
          docs: [
            {
              title: 'MDN — Basic concepts of flexbox',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Flexible_box_layout/Basic_concepts'
            },
            {
              title: 'MDN — flex-wrap',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/flex-wrap'
            },
            {
              title: 'MDN — gap',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/gap'
            },
            {
              title: 'MDN — border',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/border'
            },
            {
              title: 'MDN — border-radius',
              url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/border-radius'
            }
          ],
          xp: 20,
          starter: null,
          solution: {
            html: '<header>\n  <h1>Circuit &amp; Co.</h1>\n  <nav>\n    <a href="#products">Shop</a>\n    <a href="https://example.com">Deals</a>\n  </nav>\n</header>\n<main>\n  <section class="hero">\n    <h2>Desk gadgets for calmer workdays</h2>\n    <p>Simple, useful tech for your desk — shipped fast.</p>\n    <button class="btn">Shop now</button>\n  </section>\n  <section id="products" class="products">\n    <div class="product-grid">\n      <article class="product-card">\n        <img src="assets/products/headphones.svg" alt="Wireless headphones">\n        <h3>Pulse Headphones</h3>\n        <p class="price">$79</p>\n        <button class="btn">Add to cart</button>\n      </article>\n      <article class="product-card">\n        <img src="assets/products/keyboard.svg" alt="Compact keyboard">\n        <h3>Click Keyboard</h3>\n        <p class="price">$59</p>\n        <button class="btn">Add to cart</button>\n      </article>\n      <article class="product-card">\n        <img src="assets/products/lamp.svg" alt="Desk lamp">\n        <h3>Glow Desk Lamp</h3>\n        <p class="price">$29</p>\n        <button class="btn">Add to cart</button>\n      </article>\n    </div>\n  </section>\n</main>\n',
            css: '/* Base styles for the Circuit & Co. storefront */\nbody {\n  font-family: system-ui, sans-serif;\n  line-height: 1.6;\n  color: #1c1917;\n  background-color: #faf8f5;\n  margin: 0;\n  padding: 24px;\n}\n\nimg {\n  max-width: 100%;\n  height: auto;\n  border-radius: 8px;\n}\n\n.product-grid {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 16px;\n}\n\n.product-card {\n  padding: 16px;\n  border: 1px solid #d6d3d1;\n  border-radius: 12px;\n  background-color: #ffffff;\n}\n\n.btn {\n  background-color: #4f46e5;\n  color: #ffffff;\n  border: none;\n  padding: 10px 18px;\n  border-radius: 8px;\n  font-size: 16px;\n}\n\n.btn:hover {\n  background-color: #4338ca;\n}\n'
          },
          checks: [
            { type: 'cssComputed', selector: '.product-grid', property: 'display', equals: 'flex', desc: 'Set display: flex on .product-grid' },
            { type: 'cssRule', selector: '.product-grid', property: 'gap', desc: 'Add gap to .product-grid to space the cards' },
            { type: 'cssComputed', selector: '.product-grid', property: 'flex-wrap', equals: 'wrap', desc: 'Let the cards wrap with flex-wrap: wrap on .product-grid' },
            { type: 'cssRule', selector: '.product-card', property: 'padding', desc: 'Add padding inside .product-card' },
            { type: 'cssRule', selector: '.product-card', property: 'border', desc: 'Give .product-card a border' },
            { type: 'cssRule', selector: '.product-card', property: 'border-radius', desc: 'Round the corners of .product-card with border-radius' }
          ]
        },
        {
          id: 'project-footer',
          title: 'Add a footer and launch',
          win: 'Finish the storefront with a footer, then step back and admire your live shop.',
          learn: [
            'The ~<footer>~ element represents the footer of the page — typically copyright, links, and small print. Place it after ~</main>~ so it closes out the whole page.',
            'Once this check passes, your storefront is a complete page built from HTML and CSS you wrote yourself.'
          ],
          steps: [
            'Below ~</main>~, add a ~<footer>~ element.',
            'Inside it, add a ~<p>~ with a copyright line that includes the store name, like ~© 2026 Circuit & Co.~.',
            'Optional: add a couple of footer links.',
            'Check your work to launch the storefront.'
          ],
          hints: [
            'The footer sits outside ~<main>~: ~<footer><p>© 2026 Circuit & Co.</p></footer>~.',
            'Double-check that ~</main>~ comes before the opening ~<footer>~ tag.'
          ],
          docs: [
            {
              title: 'MDN — The Footer element (<footer>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/footer'
            },
            {
              title: 'MDN — The Main element (<main>)',
              url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/main'
            }
          ],
          xp: 20,
          starter: null,
          solution: {
            html: '<header>\n  <h1>Circuit &amp; Co.</h1>\n  <nav>\n    <a href="#products">Shop</a>\n    <a href="https://example.com">Deals</a>\n  </nav>\n</header>\n<main>\n  <section class="hero">\n    <h2>Desk gadgets for calmer workdays</h2>\n    <p>Simple, useful tech for your desk — shipped fast.</p>\n    <button class="btn">Shop now</button>\n  </section>\n  <section id="products" class="products">\n    <div class="product-grid">\n      <article class="product-card">\n        <img src="assets/products/headphones.svg" alt="Wireless headphones">\n        <h3>Pulse Headphones</h3>\n        <p class="price">$79</p>\n        <button class="btn">Add to cart</button>\n      </article>\n      <article class="product-card">\n        <img src="assets/products/keyboard.svg" alt="Compact keyboard">\n        <h3>Click Keyboard</h3>\n        <p class="price">$59</p>\n        <button class="btn">Add to cart</button>\n      </article>\n      <article class="product-card">\n        <img src="assets/products/lamp.svg" alt="Desk lamp">\n        <h3>Glow Desk Lamp</h3>\n        <p class="price">$29</p>\n        <button class="btn">Add to cart</button>\n      </article>\n    </div>\n  </section>\n</main>\n<footer>\n  <p>© 2026 Circuit &amp; Co.</p>\n</footer>\n',
            css: '/* Base styles for the Circuit & Co. storefront */\nbody {\n  font-family: system-ui, sans-serif;\n  line-height: 1.6;\n  color: #1c1917;\n  background-color: #faf8f5;\n  margin: 0;\n  padding: 24px;\n}\n\nimg {\n  max-width: 100%;\n  height: auto;\n  border-radius: 8px;\n}\n\n.product-grid {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 16px;\n}\n\n.product-card {\n  padding: 16px;\n  border: 1px solid #d6d3d1;\n  border-radius: 12px;\n  background-color: #ffffff;\n}\n\n.btn {\n  background-color: #4f46e5;\n  color: #ffffff;\n  border: none;\n  padding: 10px 18px;\n  border-radius: 8px;\n  font-size: 16px;\n}\n\n.btn:hover {\n  background-color: #4338ca;\n}\n'
          },
          checks: [
            { type: 'text', selector: 'footer p', desc: 'Add a <footer> with a <p> copyright line inside it' },
            { type: 'order', before: 'main', after: 'footer', desc: 'Place the <footer> after the </main> element' }
          ]
        }
      ]
    }
  ],

  /* Planned tracks (not built yet): official sources only. */
  upcoming: [
    {
      id: 'python',
      code: 'PY',
      title: 'Python',
      status: 'Next up',
      blurb: 'General-purpose programming basics, straight from the official tutorial.',
      source: {
        title: 'Python — The Python Tutorial',
        url: 'https://docs.python.org/3/tutorial/introduction.html'
      }
    }
  ]
};
