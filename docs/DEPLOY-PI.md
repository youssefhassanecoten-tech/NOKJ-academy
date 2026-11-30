# Deploying on a Raspberry Pi (2 GB, up to ~25 students)

This is a lean, no-Docker setup: Raspberry Pi OS Lite, Node, the embedded
database and Caddy. At idle it uses roughly **500–750 MB of RAM**, leaving over
1 GB for browser sessions on a 2 GB Pi.

| Part | Recommendation |
|---|---|
| Pi | Pi 4 (2 GB) or better. Pi 3/Zero is too small. |
| OS | Raspberry Pi OS **Lite (64-bit)**, Bookworm |
| Imager | Official Raspberry Pi Imager |
| Storage | SD card for the OS; **USB3 SSD** for `/srv/nokj/data` |
| Network | Wired Ethernet |
| HTTPS | Caddy (automatic Let's Encrypt) |
| Database | Embedded PGlite, persisted to the SSD |
| Domain | Point `@` and `www` at the Pi's public IP |

## 1. Flash the card

1. Open Raspberry Pi Imager → **Choose OS → Other → Raspberry Pi OS (64-bit) Lite**.
2. Click the gear (OS Customisation) and set:
   - hostname: `nokj-pi`
   - username/password: your own (not the default `pi`)
   - SSH: **enabled**
   - timezone and, if needed, WiFi credentials
3. Write to a 32–64 GB card and boot the Pi.

## 2. First boot

```bash
ssh <your-user>@nokj-pi.local
sudo apt update && sudo apt full-upgrade -y
sudo reboot
```

Give the Pi a **static DHCP lease** in your router so its IP never changes.

Optional memory saving if you use Ethernet only — add to `/boot/firmware/config.txt`:

```
dtoverlay=disable-wifi
dtoverlay=disable-bt
```

Install zram so the 2 GB never hard-OOMs during installs:

```bash
sudo apt install -y zram-tools
# defaults are fine; reboot to activate
```

## 3. Install the runtime

```bash
sudo apt install -y git curl

# Node 20 LTS (ARM64)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Caddy (the repository package is enough)
sudo apt install -y caddy

node --version   # v20.x
```

## 4. Install the app

```bash
sudo adduser --system --group nokj
sudo mkdir -p /srv/nokj/data
sudo chown -R nokj:nokj /srv/nokj

sudo -u nokj git clone https://github.com/youssefhassanecoten-tech/NOKJ-academy.git /srv/nokj/app
cd /srv/nokj/app/backend
sudo -u nokj npm install
```

The paths in the supplied service and Caddy files assume the app is at
`/srv/nokj` with `frontend/` and `backend/` directly inside it. The clone above
puts it at `/srv/nokj/app`. Either move it up one level, or edit the paths in
`deployment/Caddyfile` and `deployment/nokj-api.service`. To keep the supplied
files unchanged, clone like this instead:

```bash
sudo -u nokj git clone https://github.com/youssefhassanecoten-tech/NOKJ-academy.git /srv/nokj
```

## 5. Configure the app

Edit **`frontend/scripts/deploy-config.js`**:

```js
window.NOKJ_API_BASE = 'https://your-domain.com';
```

Keep `NOKJ_SIGNALING_URL` empty unless the WebRTC hub lives elsewhere.

Copy and edit the service file:

```bash
sudo cp /srv/nokj/deployment/nokj-api.service /etc/systemd/system/
sudo nano /etc/systemd/system/nokj-api.service
```

Replace:
- `JWT_SECRET` — a long random string
- `CORS_ORIGIN` — `https://your-domain.com`

Then:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now nokj-api
sudo systemctl status nokj-api
```

## 6. Configure HTTPS

```bash
sudo cp /srv/nokj/deployment/Caddyfile /etc/caddy/Caddyfile
echo 'NOKJ_DOMAIN=your-domain.com' | sudo tee -a /etc/default/caddy
sudo systemctl restart caddy
```

Ports **80 and 443** must be reachable from the internet (forward them on your
router). Caddy obtains and renews the certificate automatically.

### If your ISP uses CGNAT (no port forwarding)

Use a free Cloudflare Tunnel instead:
- Move the domain's nameservers to Cloudflare (free).
- Install `cloudflared` and create a tunnel pointing to `http://localhost:80`.
- Cloudflare terminates TLS, so change the Caddyfile site address to `:80` and
  remove the www redirect (or handle www in Cloudflare).

## 7. DNS

At your registrar/Cloudflare, create:

| Type | Name | Value |
|---|---|---|
| A | `@` | Pi's public IP |
| A | `www` | Pi's public IP |

Wait for TTL, then check `dig your-domain.com`.

## 8. Verify

```bash
curl https://your-domain.com/api/health
# {"ok":true}

cd /srv/nokj/backend && npm run smoke
```

Open the site in a browser, sign in as `admin@nokj.com` / `admin123`, then try
a teacher and a student account. Check the browser console for errors.

## 9. Backups

The embedded database lives in `/srv/nokj/data`. Copy that directory nightly
to somewhere else — an external USB disk, another machine, or object storage:

```bash
# example: nightly snapshot to a mounted backup disk
0 3 * * * rsync -a /srv/nokj/data/ /mnt/backup/nokj-data/
```

Stop the API with `sudo systemctl stop nokj-api` before taking a manual copy;
that lets it flush cleanly. **Never `kill -9` the API** — the server closes the
database on SIGTERM, which is what writes pending data to disk. A helper is
provided:

```bash
sudo systemctl stop nokj-api
cd /srv/nokj/backend && sudo -u nokj npm run backup /mnt/backup
sudo systemctl start nokj-api
```

After deployment, probe the API with 25 concurrent requests:

```bash
cd /srv/nokj && NOKJ_API_URL=https://your-domain.com npm run test:load
```

For production, set `window.NOKJ_PRODUCTION = true` in
`frontend/scripts/deploy-config.js`; that hides the demo-account shortcuts and
the GitHub feedback panel. Auth routes are rate limited and security-relevant
events are written to the service log (`journalctl -u nokj-api`).

## 10. Updating

```bash
cd /srv/nokj
sudo -u nokj git pull
cd backend && sudo -u nokj npm install
sudo systemctl restart nokj-api
```

## 11. Capacity and limits

- 25 light users: comfortable on 2 GB. 50 is possible but watch memory.
- Use wired Ethernet and an SSD; SD cards wear out under database writes.
- The shared-data endpoint (`/api/state`) is **last-write-wins**. It is fine for
  a demo and for sequential work, but two students editing at the same moment
  can overwrite each other. Proper entity endpoints for courses, homework and
  grades are the remaining work before real concurrent classroom use.

## 12. Working during a Russian network allowlist

If access is restricted to an allowlist during emergency periods:

- Use your **.ru domain** and a server with a **Russian IP**. GitHub Pages,
  Cloudflare and foreign VPS addresses are the first things to disappear.
- The map library and its fonts are already bundled locally. Only tile imagery
  is external. To keep tile requests on your own domain, set in
  `frontend/scripts/deploy-config.js`:
  ```js
  window.NOKJ_TILES_URL   = '/tiles/base/{z}/{x}/{y}.png';
  window.NOKJ_TOPO_URL    = '/tiles/topo/{z}/{x}/{y}.png';
  window.NOKJ_TERRAIN_URL = '/tiles/terrain/{z}/{x}/{y}.png';
  ```
  and keep the `/tiles/*` handlers in the supplied Caddyfile. The browser then
  only ever contacts your domain; Caddy fetches the tiles server-side.
- If the *server* also loses access to foreign tile hosts, you need a Russian
  tile mirror or a locally hosted tile set. That is the one part that cannot be
  solved in code alone — it needs a data source.
- Allowlist membership is decided by the regulator or your ISP, not by the
  application. A `.ru` domain and Russian hosting are necessary but may not be
  sufficient; ask your provider whether your domain/IP is included.

### Home Pi behind CGNAT

If your home connection has no public IPv4 (CGNAT), you cannot port-forward.
Use a **Russian VPS** with a WireGuard tunnel: the Pi connects *outbound* to the
VPS, and the VPS terminates your `.ru` domain and proxies to the Pi. This keeps
the public address Russian and avoids Cloudflare entirely. Running `cloudflared`
would work technically but puts a foreign CDN in front of the site, which is
exactly what an allowlist may block.
