// Central site configuration. Everything content-, URL- or contact-related lives here.
// Read at build time by vite.config.js (metadata + static markup) and at runtime by src/.

export const SITE = {
  name: 'KARVON.STUDIO',
  shortName: 'KARVON',

  // Public URL of the deployed site (GitHub Pages project page).
  // Change this if a custom domain is added: canonical, og:url and og:image use it.
  url: 'https://apj21-s.github.io/karvon.studio/',

  email: 'hello.karvon.studio@gmail.com',

  title: 'KARVON.STUDIO',
  description:
    'KARVON.STUDIO is an independent product studio. We choose problems worth solving, build the products that solve them, and keep running them. ACEIIIT and Artora by June are live.',
  themeColor: '#5E7285',

  // Products are rendered from this list, in this order (src/config/render.js).
  // `screens` are 1600x900 captures of the live product; each also needs an 800 px copy named <src>-800.webp.
  products: [
    {
      id: 'aceiiit',
      index: '001',
      name: 'ACEIIIT',
      logo: 'products/aceiiit.svg',
      category: 'Preparation for the UGEE entrance exam',
      summary:
        'A preparation platform for UGEE, the entrance exam for IIIT Hyderabad, built around timed mock tests in the real format and a clear analysis of every attempt.',
      audience: 'Students preparing for UGEE (SUPR and REAP papers).',
      problem:
        'UGEE combines two papers with their own timing and an interview, yet most preparation material treats it like any other entrance exam. Students rarely get to rehearse the real format, and practice tests rarely say what to fix next.',
      capabilities: [
        { title: 'UGEE-pattern mock tests', text: 'SUPR then REAP, each with its own timer, enforced on the server and auto-submitted when time runs out.' },
        { title: 'Exam-style navigation', text: 'A question palette with answered, unanswered and marked-for-review states.' },
        { title: 'Rank and percentile', text: 'Every attempt is placed against other attempts on the same test.' },
        { title: 'Section and topic analysis', text: 'Accuracy and time spent per question, broken down by section and topic.' },
        { title: 'Weak-area identification', text: 'Patterns across attempts surface the topics that need work first.' },
        { title: 'Solutions and practice', text: 'Worked solutions in review, a practice mode and a study planner.' },
      ],
      flow: ['SUPR', 'REAP', 'Analysis', 'Weak areas'],
      // Public pages of aceiiit.in, and the mock portal running with its demo account.
      screens: [
        { label: 'Practice', src: 'products/screens/aceiiit-practice', text: 'Mock tests in the real format: SUPR, then REAP, timed like the day.', alt: 'The ACEIIIT exam screen: a question, the on-screen calculator, the timer and the question palette' },
        { label: 'Analyse', src: 'products/screens/aceiiit-analyse', text: 'A report after every attempt: rank, percentile and what to fix first.', alt: 'An ACEIIIT result report: score, rank, percentile, accuracy and a plan for the next mock' },
        { label: 'Learn', src: 'products/screens/aceiiit-learn', text: 'Study plans and guides for the weeks a student has left.', alt: 'ACEIIIT study plans for 90, 60 and 30 days before the exam' },
        { label: 'Interview', src: 'products/screens/aceiiit-interview', text: 'Guides for the interview round that decides the final offer.', alt: 'The ACEIIIT interview preparation hub' },
      ],
      links: [
        // URLs taken from the ACEIIIT codebase; confirm before launch.
        { label: 'Visit ACEIIIT', href: 'https://aceiiit.in', primary: true },
        { label: 'Open the mock portal', href: 'https://mock.aceiiit.in' },
      ],
    },
    {
      id: 'artora',
      index: '002',
      name: 'Artora',
      byline: 'by June',
      logo: 'products/artora.svg',
      category: 'Hand-painted totes, ready-made or commissioned',
      summary:
        'A storefront and commission studio for Artora by June: ready-made hand-painted totes, and one-of-one canvases painted from a memory the customer sends in a letter.',
      audience: 'People looking for a personal, hand-painted gift or keepsake, shipped pan-India.',
      problem:
        'A one-person craft studio usually runs on DMs and screenshots: quotes, sketches, deposits and shipping all get lost in chat. Customers cannot see where their piece is, and the studio cannot keep track.',
      capabilities: [
        { title: 'Shop with cart and checkout', text: 'Ready-made totes with coupons, gift wrap, a free-shipping threshold and notify-me for sold-out pieces.' },
        { title: 'A "Dear June" commission letter', text: 'Five gentle steps: the memory, a canvas, reference photos, details, and a note.' },
        { title: 'Quote, sketch, approve', text: 'June replies with a sketch and a quote; nothing is charged until the customer approves.' },
        { title: 'Deposit, then balance', text: 'Razorpay (UPI, cards, netbanking): 50% to start painting, the rest before it ships.' },
        { title: 'Gifts and store credit', text: 'Gift cards, bundles, saved totes and one gentle abandoned-cart reminder.' },
        { title: 'A studio admin', text: 'Orders, commissions, products, coupons, reviews and site copy, from a phone.' },
      ],
      flow: ['Letter', 'Sketch', 'Deposit', 'Painted', 'Shipped'],
      flowLabel: 'How an Artora commission flows',
      // Screens from the live Artora shop.
      screens: [
        { label: 'Story', src: 'products/screens/artora-store', text: 'The home page, led by one-of-one painted pieces.', alt: 'The Artora by June home page: "Some moments deserve more than a photograph", beside a hand-painted tote' },
        { label: 'Shop', src: 'products/screens/artora-shop', text: 'Ready-made totes, painted one at a time.', alt: 'The Artora shop: ready-made hand-painted totes such as Sunday Sun, Movie Night and Pawprint Picnic' },
        { label: 'Commission', src: 'products/screens/artora-commission', text: 'The order form, written as a letter to June in five steps.', alt: 'The Artora commission letter: "Dear June, I would like you to paint...", starting with the choice of canvas' },
        { label: 'Gifts', src: 'products/screens/artora-gifts', text: 'Pick the occasion and the date, and June suggests what to order.', alt: 'The Artora gifts page, with a gifting date and five occasions' },
      ],
      links: [
        { label: 'Visit Artora', href: 'https://artorabyjune.vercel.app', primary: true },
      ],
    },
  ],
};
