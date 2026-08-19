# Nginx deployment

1. Copy the application to `/opt/slate-messaging-api` and create its `.env` file. Keep `HOST=127.0.0.1` so Node is not directly public.
2. Run `npm ci` and `npm run build` in that directory.
3. Replace `api.example.com` in `nginx/messaging-api.conf` with the actual domain.
4. Enable the temporary HTTP-only config so Certbot can verify the domain:

```bash
sudo cp deploy/nginx/messaging-api-http.conf /etc/nginx/sites-available/messaging-api
sudo ln -s /etc/nginx/sites-available/messaging-api /etc/nginx/sites-enabled/messaging-api
sudo nginx -t
sudo systemctl reload nginx
```

5. Obtain the TLS certificate, then install the HTTPS API config:

```bash
sudo certbot certonly --webroot -w /var/www/html -d api.example.com
sudo cp deploy/nginx/messaging-api.conf /etc/nginx/sites-available/messaging-api
sudo nginx -t
sudo systemctl reload nginx
```

6. Replace the `WorkingDirectory` and `User` in `systemd/messaging-api.service` if needed, then install and start the service:

```bash
sudo cp deploy/systemd/messaging-api.service /etc/systemd/system/messaging-api.service
sudo systemctl daemon-reload
sudo systemctl enable --now messaging-api
sudo systemctl status messaging-api
```

The public API URLs are `https://api.example.com/api/email-requests` and `https://api.example.com/api/sms-requests`. Send the required `X-API-Key` header with each request.
