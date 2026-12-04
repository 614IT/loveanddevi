# EmDash Marketing Template (Cloudflare)

A conversion-focused landing page template built with [EmDash](https://github.com/emdash-cms/emdash) and deployed on Cloudflare Workers with D1 and R2. Modular content blocks let you assemble pages from reusable sections without touching code.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/emdash-cms/templates/tree/main/marketing-cloudflare)

![Marketing template homepage](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/marketing/latest/homepage-light-desktop.jpg)

## What's Included

- Hero section with CTAs
- Feature grid
- Testimonials
- Pricing cards
- FAQ accordion
- Contact page with direct email links
- SEO metadata and JSON-LD
- Dark/light mode

## Pages

| Page | Route |
|---|---|
| Homepage | `/` |
| Pricing | `/pricing` |
| Contact | `/contact` |
| 404 | fallback |

## Screenshots

| | Desktop | Mobile |
|---|---|---|
| Light | ![homepage light desktop](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/marketing/latest/homepage-light-desktop.jpg) | ![homepage light mobile](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/marketing/latest/homepage-light-mobile.jpg) |
| Dark | ![homepage dark desktop](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/marketing/latest/homepage-dark-desktop.jpg) | ![homepage dark mobile](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/marketing/latest/homepage-dark-mobile.jpg) |

## Infrastructure

- **Runtime:** Cloudflare Workers
- **Database:** D1
- **Storage:** R2
- **Framework:** Astro with `@astrojs/cloudflare`

## Local Development

```bash
npm install
npm run dev
```

Open http://localhost:4321/_emdash/admin and complete the setup wizard. EmDash runs database migrations and applies the marketing seed during setup. The site is available at http://localhost:4321.

### Love and Devi visual pages

In a fresh local instance, choose **Set up EmVB** in **Pages VisualBuilder**. Create Home and Retreats from their saved layouts using the dev server's URL.

```bash
npx emdash content create emvb_pages --slug home --file seed/home-emvb.json --draft --url http://localhost:4321
npx emdash content create emvb_pages --slug retreats --file seed/retreats-emvb.json --draft --url http://localhost:4321
```

Open the drafts in Pages VisualBuilder to edit, preview, and publish them. The published Home page appears at `/`, and Retreats appears at `/retreats`.

Open **Menus → Site Header** in EmDash to edit the public header links and dropdowns. The layout reads this menu by its name, `love-and-devi`. A fresh CMS without the menu uses the default navigation, which links to the original Pages site for pages still awaiting migration.

Load the other information pages and Contact as EmVB drafts using the same dev server. Review their heading order, paragraph breaks, links, and image groups in desktop and mobile previews. Repeat the command with `--publish` to publish the imported drafts that still match the source. The default navigation picks up locally published pages automatically.

```sh
python3 -B scripts/import-archive-pages.py --url http://localhost:4328
```

Signed-in editors can open **Edit in Visual Builder** from any published EmVB page. To start a new page in EmVB, insert **Retreat announcement**, **Testimonial**, or **Photo gallery** from **Add → My sections**. Install the starter layouts in a fresh local instance with this command.

```sh
python3 -B scripts/import-emvb-starters.py --url http://localhost:4328
```

When adding an image or background in Visual Builder, open **Choose from library**. Select a folder such as **Incoming Assets**, search by filename, or use **Load more images** to browse earlier uploads.

### Weebly writing and comments

Use **Edit this page** on a poem or blog entry to edit its title and writing in place. The EmDash toolbar saves drafts and publishes them. The original post paths and comment anchors open the new discussion. New comments and replies can be approved in **Comments** in the EmDash sidebar.

Published writing appears in `/poems` and `/blog-entries`, their month and category archives, and the `/poems/rss.xml` and `/blog-entries/rss.xml` feeds. Readers can subscribe from a post or discover both feeds from the homepage. The original `/5/feed` and `/8/feed` URLs redirect to their corresponding feeds.

Search boxes on the writing pages open `/writing/search`, which matches titles and text in both published collections. The archive importer enables both EmDash search indexes. On an existing CMS instance, enable Search for Poems and Blog entries in their content type settings and verify that both collections are indexed.

To import the archive into a fresh local instance after setup, run this command with the Astro dev server running. The script uses Python and Beautiful Soup. It restores the saved category assignments and keeps existing posts and comment records on repeat runs.

```sh
python3 -B scripts/import-weebly-writing.py --url http://localhost:4328
```

### Love and Devi Shop

With EmVB already set up, install the shop on the local dev site.

```sh
python3 -B scripts/install-shop.py --url http://localhost:4328 --publish
```

In EmDash, open **Shop → Products** to create a listing, add photos, and set the price and stock. Add the dimensions, materials, and maker where they apply. Drag the photo blocks to reorder them. The first photo becomes the cover, and buyers can open a larger view of each photo. Use **Preview** to check a draft and **Publish** to make it visible at `/shop`.

Manage terms in **Shop Categories** and assign them in the product editor. Visitors can search by item name, maker, material, or description, and narrow the results by category and availability as those choices appear in the catalog.

Open **Shop → Storefront → Featured Items** to arrange featured listings and enter the dispatch origin, shipping destinations, dispatch estimate, shipping costs, and returns information. Publish the record to show those details in the catalog and on product pages. Open **Edit in Visual Builder** from `/shop` to change the introduction and arrange the sections above the listings.

To sell an item online, set its price and stock, paste its hosted checkout URL into **Buy link**, and turn on **Enable Buy now**. The signed-in product preview shows a **Buy now setup** section with any missing details. Match the price and currency in the checkout provider and EmDash. Set the available quantity with the checkout provider for one-of-a-kind pieces, and use its dashboard for payments and orders.

Add `--checkout-demo` to the local install command to create the Woven Pouch example. Open **Try the Buy now demo** on the Shop page and place a sample order with a simulated payment.

## Deploying

```bash
npx wrangler login
npm run deploy
```

The first deployment provisions the named D1 database and R2 bucket from `wrangler.jsonc`. See [Deploy to Cloudflare](https://docs.emdashcms.com/deployment/cloudflare/) for production setup, or use the deploy button above.

## See Also

- [Node.js variant](../marketing) -- same template using SQLite and local file storage
- [All templates](../)
- [EmDash documentation](https://docs.emdashcms.com/)
