import type {Config, Plugin} from '@docusaurus/types';
import type {Options, ThemeConfig} from '@docusaurus/preset-classic';
import type {PrismTheme} from 'prism-react-renderer';

function codeTheme(dark: boolean): PrismTheme {
  return {
    plain: {color: dark ? '#e9eef9' : '#172433', backgroundColor: dark ? '#0e1013' : '#f3f6fa'},
    styles: [
      {types: ['comment', 'prolog', 'doctype'], style: {color: dark ? '#939eaf' : '#516175'}},
      {types: ['keyword', 'tag', 'selector', 'operator'], style: {color: dark ? '#70baff' : '#005cae'}},
      {types: ['string', 'attr-value', 'inserted'], style: {color: dark ? '#8be197' : '#176023'}},
      {types: ['number', 'boolean', 'constant', 'deleted'], style: {color: dark ? '#ffba82' : '#904300'}},
      {types: ['function', 'class-name', 'attr-name'], style: {color: dark ? '#96e0de' : '#006767'}},
    ],
  };
}

function browserOnlyMermaid(): Plugin<unknown> {
  return {
    name: 'a2swe-browser-mermaid',
    configureWebpack(_config, isServer, {currentBundler}) {
      return {plugins: [new currentBundler.instance.DefinePlugin({
        __A2SWE_BROWSER__: JSON.stringify(!isServer),
      })]};
    },
  };
}

const config: Config = {
  title: 'a2swe Documentation',
  tagline: 'Engineering specification for the anything-to-explainer production system',
  favicon: 'img/favicon.svg',
  url: 'https://darbotlm.github.io',
  baseUrl: '/a2swe/',
  organizationName: 'DarbotLM',
  projectName: 'a2swe',
  trailingSlash: false,
  plugins: [browserOnlyMermaid],
  onBrokenLinks: 'throw',
  markdown: {
    mermaid: true,
    hooks: {
      onBrokenMarkdownLinks: 'throw',
    },
  },
  presets: [
    [
      'classic',
      {
        docs: {
          path: 'content',
          routeBasePath: 'docs',
          sidebarPath: './sidebars.ts',
          editUrl: 'https://github.com/DarbotLM/a2swe/edit/main/docs/',
          showLastUpdateAuthor: true,
          showLastUpdateTime: true,
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
        sitemap: {
          changefreq: 'weekly',
          priority: 0.5,
        },
      } satisfies Options,
    ],
  ],
  themeConfig: {
    colorMode: {
      defaultMode: 'dark',
      disableSwitch: false,
      respectPrefersColorScheme: false,
    },
    navbar: {
      title: 'a2swe',
      logo: {alt: '', src: 'img/a2swe-terminal.svg', width: 36, height: 36},
      items: [
        {type: 'docSidebar', sidebarId: 'guideSidebar', position: 'left', label: 'Guide'},
        {to: '/docs/sdk/overview', label: 'SDK', position: 'left'},
        {to: '/docs/specifications/system-contract', label: 'Specifications', position: 'left'},
        {to: '/video-library', label: 'Video Library', position: 'left'},
        {to: '/templates', label: 'Templates', position: 'left'},
        {to: '/tagging', label: 'Tagging', position: 'left'},
        {href: 'https://github.com/DarbotLM/a2swe/releases/latest', label: 'Download', position: 'right'},
        {href: 'https://github.com/DarbotLM/a2swe', label: 'GitHub', position: 'right'},
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: 'Documentation',
          items: [
            {label: 'Getting started', to: '/docs/getting-started/installation'},
            {label: 'Architecture', to: '/docs/architecture/system-overview'},
            {label: 'CLI reference', to: '/docs/reference/command-line'},
          ],
        },
        {
          title: 'Project',
          items: [
            {label: 'GitHub', href: 'https://github.com/DarbotLM/a2swe'},
            {label: 'Issue tracker', href: 'https://github.com/DarbotLM/a2swe/issues'},
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} a2swe contributors.`,
    },
    prism: {
      theme: codeTheme(false),
      darkTheme: codeTheme(true),
      additionalLanguages: ['bash', 'powershell', 'python', 'typescript', 'json', 'markdown'],
    },
  } satisfies ThemeConfig,
};

export default config;
