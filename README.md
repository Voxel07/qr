# QR Studio

Generate QR codes from a link or text and choose a module shape. Choose, drop, or paste a PNG, JPEG, or WebP image to add it to the center of the code. Changes appear as you edit.

Set the download width and height in pixels for SVG, PNG, or PDF. Rectangular exports center the square QR code on a white background. PDF embeds a lossless image at the selected resolution, with a page size of 96 pixels per inch.

The app runs entirely in the browser. It has no API, external assets, analytics, or persistent storage. Center images are resized locally and embedded in the downloaded files.

## Run with Docker

```sh
docker compose up --build -d
```

Open `http://localhost:8080`. Compose binds to loopback by default. For remote access, serve it behind an HTTPS reverse proxy.

The image uses Bun for the build and serves the compiled files with non-root Alpine Nginx. Compose uses a read-only filesystem and no Linux capabilities. Its in-memory `/tmp` mount gives Nginx a writable location for its PID file and temporary directories. Logo processing and downloads run in the browser. Nginx disables access logs and serves a Content Security Policy that blocks scripts from making network requests.

## Publish a version to GitHub Container Registry

Push a numeric version tag on a commit that includes `.github/workflows/container.yml`.

```sh
git tag 0.1.4
git push origin 0.1.4
```

GitHub Actions builds the Linux amd64 image and publishes it to `ghcr.io/<owner>/<repository>:0.1.4` using the workflow's `GITHUB_TOKEN`. Use lowercase owner and repository names when pulling the image.

## Develop locally

```sh
bun install --frozen-lockfile
bun run dev
```

Run `bun run check` for type checks and `bun run build` to write the static site to `dist/`.
