# mingeonxe.github.io

Source for the [research and publications site](https://mingeonxe.github.io/).

GitHub Pages serves the `docs/` directory on `main` over HTTPS.
The site uses plain static files. No build step is required.

## Publish the homepage

1. Add `docs/index.html` and place any public assets under `docs/`.
2. Run `python3 -m http.server 8000 --bind 127.0.0.1 --directory docs` from the repository root and preview the site at <http://127.0.0.1:8000/>.
3. Commit the reviewed files and push to `main`. Check [deployment status](https://github.com/mingeonxe/mingeonxe.github.io/actions).

This repository is public, including files outside `docs/`. Keep unpublished work and private data out of Git.
