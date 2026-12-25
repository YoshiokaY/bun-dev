import path from "node:path";

/** サイト内の / から始まるパスか（//example.com は外部なので除く） */
const isRootPath = (link: string) => /^\/(?!\/)/.test(link);

/** /about/index.html と /about は、どちらも /about として比べる */
const normalizeUrl = (url: string) => {
  const pathname = url.replace(/(^|\/)index\.(html|php)$/, "$1").replace(/(?<=.)\/$/, "");
  try {
    return decodeURI(pathname);
  } catch {
    return pathname;
  }
};

/** / から始まるパスを、page（htdocs からのパス）から見た相対パスにする */
const toRelative = (link: string, page: string) => {
  const [, pathname, suffix] = /^([^?#]*)(.*)$/s.exec(link) ?? ["", link, ""];
  const relative = path.posix.relative(path.posix.dirname(`/${page}`), pathname);
  if (!pathname.endsWith("/")) return `${relative || "."}${suffix}`;
  return `${relative || "."}/${suffix}`;
};

const linkAttributes = ["href", "src", "action", "formaction", "poster", "data"];

/** HTML の中の / から始まるパスを、page から見た相対パスにそろえる */
export const toRelativeLinks = (html: string, page: string) =>
  new HTMLRewriter()
    .on("*", {
      element(element) {
        for (const name of linkAttributes) {
          const link = element.getAttribute(name);
          if (link && isRootPath(link)) element.setAttribute(name, toRelative(link, page));
        }
        const srcset = element.getAttribute("srcset");
        if (srcset)
          element.setAttribute(
            "srcset",
            srcset.replace(/(^\s*|,\s+)(\/(?!\/)[^\s,]*)/g, (_, before: string, link: string) => before + toRelative(link, page))
          );
      },
    })
    .transform(html);

/** page 自身へのリンクに aria-current="page" を付ける */
export const markCurrentLinks = (html: string, page: string) =>
  new HTMLRewriter()
    .on("a[href]", {
      element(element) {
        const link = element.getAttribute("href") ?? "";
        if (!isRootPath(link) || element.hasAttribute("aria-current")) return;
        if (normalizeUrl(link) === normalizeUrl(`/${page}`)) element.setAttribute("aria-current", "page");
      },
    })
    .transform(html);
