# BÀI TẬP LỚN - LẬP TRÌNH WEB

| | |
|---|---|
| **Họ và tên** | Nguyễn Phú Hưng |
| **Mã sinh viên** | K235480106091 |
| **Lớp** | K59KMT.K01 |
| **Học phần** | Lập trình Web |
| **Website 1** | https://web1.hungtienganh.id.vn |
| **Website 2 (API)** | https://web2.hungtienganh.id.vn |
| **API** | https://web2.hungtienganh.id.vn/api/sinhvien |
| **Mã nguồn** | https://github.com/phuhung2805/BTL_Web_K235480106091_NguyenPhuHung |
| **Báo cáo Word (quy trình từng bước)** | [K235480106091_NguyenPhuHung_BaoCao_BTL_LapTrinhWeb.docx](K235480106091_NguyenPhuHung_BaoCao_BTL_LapTrinhWeb.docx) |

---

## Cấu trúc dự án

```
BTL_Web_K235480106091_NguyenPhuHung/
├── docker-compose.yml          # 5 dịch vụ: nginx, nodered, mariadb, phpmyadmin, cloudflared
├── .env.example                # mẫu biến môi trường (mật khẩu DB, token Cloudflare)
├── nginx/conf.d/
│   ├── site1.conf              # web1.hungtienganh.id.vn
│   ├── site2.conf              # web2.hungtienganh.id.vn + location /api/ -> Node-RED
│   └── admin.conf              # nodered.* và pma.*
├── sites/site1/index.html      # Website 1
├── sites/site2/index.html      # Website 2 (fetch API)
├── nodered/data/flows.json     # flow Node-RED: http in -> function -> http response
├── nodered/function_xuly.js    # mã của node function (để đọc/báo cáo)
├── mariadb/init/01_init.sql    # dữ liệu mẫu
└── images/                     # ảnh minh chứng
```

Sơ đồ luồng truy cập:

![Sơ đồ kiến trúc](images/00_kien_truc.png)

```
Trình duyệt ──HTTPS──> Cloudflare ──Tunnel──> cloudflared ──HTTP──> nginx:80
                                                                  ├─ web1.* -> /usr/share/nginx/site1
                                                                  ├─ web2.* -> /usr/share/nginx/site2
                                                                  │           └─ /api/* -> nodered:1880
                                                                  ├─ nodered.* -> nodered:1880 (editor)
                                                                  └─ pma.* -> phpmyadmin:80 -> mariadb:3306
```

---

# BÀI TẬP 1: HẠ TẦNG MÁY CHỦ VÀ MULTI-DOMAIN HOSTING

## 1.1. Thiết lập môi trường Linux (WSL2 - Ubuntu)

Máy dùng Windows 11 có sẵn WSL2 với bản phân phối **Ubuntu 26.04.1 LTS** (nhân 6.6.87.2-microsoft-standard-WSL2, WSL 2.6.3.0). Kiểm tra:

```powershell
wsl -l -v                 # Ubuntu  Running  2
```
```bash
lsb_release -a            # Ubuntu 26.04.1 LTS (resolute)
uname -r                  # 6.6.87.2-microsoft-standard-WSL2
```

![Cài đặt WSL Ubuntu](images/01_wsl_ubuntu.png)

## 1.2. Cài đặt Docker và Docker Compose

Docker Engine và Docker Compose được cài từ kho gói của Ubuntu, sau đó thêm user vào nhóm `docker` để chạy không cần `sudo`:

```bash
sudo apt install -y docker.io docker-compose-v2
sudo usermod -aG docker $USER      # đăng nhập lại để có hiệu lực
docker --version                   # Docker version 29.1.3
docker compose version             # Docker Compose version 2.40.3
docker run --rm hello-world
```

![Docker đã cài đặt](images/02_docker_version.png)

## 1.3. Chuẩn bị tên miền và Cloudflare Tunnel

1. Tên miền `hungtienganh.id.vn` dùng nameserver của Cloudflare (trạng thái Active).
2. Trên Cloudflare: **Networking → Tunnels → Create Tunnel**, đặt tên `btl-k235480106091`.
3. Nút *Continue* bị khoá khi connector chưa kết nối, nên vào trang chi tiết tunnel → tab **Routes** → *Add route* →
   *Published application*, thêm 4 tên miền phụ, tất cả trỏ về service `http://nginx:80` (tên dịch vụ trong mạng Docker).
   Cloudflare tự tạo bản ghi CNAME.
4. Token của tunnel (mục *Add a replica*) được ghi thẳng từ clipboard vào `.env` (`TUNNEL_TOKEN=...`) bằng script, không hiện ra màn hình.

| Subdomain | Service |
|---|---|
| web1.hungtienganh.id.vn | http://nginx:80 |
| web2.hungtienganh.id.vn | http://nginx:80 |
| nodered.hungtienganh.id.vn | http://nginx:80 |
| pma.hungtienganh.id.vn | http://nginx:80 |

![Tạo Cloudflare Tunnel](images/03_cloudflare_tunnel.png)
![Public Hostnames](images/04_public_hostnames.png)

## 1.4. Tệp docker-compose.yml

```yaml
name: btl_web_k235480106091_nguyenphuhung

services:
  nginx:
    image: nginx:1.27-alpine
    ports: ["8088:80"]
    volumes:
      - ./nginx/conf.d:/etc/nginx/conf.d:ro
      - ./sites/site1:/usr/share/nginx/site1:ro
      - ./sites/site2:/usr/share/nginx/site2:ro
  nodered:
    image: nodered/node-red:4.0
    environment: [NODERED_ADMIN_HASH=${NODERED_ADMIN_HASH}]   # mật khẩu trình soạn (bcrypt)
    volumes: [./nodered/data:/data]
  mariadb:
    image: mariadb:11
    environment:
      MARIADB_ROOT_PASSWORD: ${MARIADB_ROOT_PASSWORD}
      ...
  phpmyadmin:
    image: phpmyadmin:5
    environment: { PMA_HOST: mariadb }
  cloudflared:
    image: cloudflare/cloudflared:latest
    command: tunnel --no-autoupdate run --token ${TUNNEL_TOKEN}
```

(Xem bản đầy đủ trong [docker-compose.yml](docker-compose.yml).)

## 1.5. Cấu hình Nginx cho 2 tên miền (Virtual Host)

`nginx/conf.d/site1.conf`:

```nginx
server {
    listen 80 default_server;
    server_name web1.hungtienganh.id.vn localhost;
    root  /usr/share/nginx/site1;
    index index.html;
}
```

`nginx/conf.d/site2.conf`:

```nginx
server {
    listen 80;
    server_name web2.hungtienganh.id.vn;
    root  /usr/share/nginx/site2;
    index index.html;
}
```

Nginx chọn khối `server` theo header `Host` mà Cloudflare chuyển tới, nhờ đó 1 container nginx phục vụ độc lập 2 website.

## 1.6. Khởi chạy hệ thống

```bash
cd ~/BTL_Web_K235480106091_NguyenPhuHung
cp .env.example .env && nano .env
docker compose up -d
docker compose ps
docker compose logs cloudflared | tail
```

Nginx được publish ra cổng **8088** của máy (cổng 80/8080 đang bị một bài tập cũ chiếm). Từ Internet, người dùng truy cập qua Cloudflare Tunnel nên không cần mở cổng nào.

![docker compose ps](images/05_compose_ps.png)
![Tunnel HEALTHY](images/06_tunnel_healthy.png)

## 1.7. Kết quả

![Website 1 qua tên miền thật](images/07_web1.png)
![Website 2 qua tên miền thật](images/08_web2.png)
![API trả JSON](images/13_api_json.png)
![phpMyAdmin](images/09_phpmyadmin.png)
![Node-RED editor](images/10_nodered.png)

## 1.8. Tổng kết và bài học kinh nghiệm (Bài 1)

| Lỗi gặp phải | Nguyên nhân | Cách khắc phục |
|---|---|---|
| `permission denied while trying to connect to the docker API at unix:///var/run/docker.sock` | User `hung` chưa thuộc nhóm `docker`, socket chỉ cho `root:docker` | `usermod -aG docker hung`, mở lại phiên WSL |
| `docker compose up` báo cổng đã được dùng | Bộ container của bài tập cũ đang chiếm cổng 80, 8080, 1880 | Đổi cổng publish của nginx sang `8088:80`; container mới đặt `container_name` riêng (`btl_*`) để không trùng |
| Trang tạo Tunnel không cho bấm **Continue** | Cloudflare chờ connector kết nối mới cho sang bước tiếp | Vào trang chi tiết tunnel → tab **Routes** → *Add route* để thêm 4 *Published application* trước, chạy connector sau |
| Website báo **Cloudflare Tunnel error (530)** dù trước đó chạy bình thường | WSL tự tắt máy ảo khi không còn cửa sổ Ubuntu nào mở → toàn bộ container (kể cả `cloudflared`) dừng theo | Giữ WSL luôn chạy bằng một tiến trình nền `wsl -d Ubuntu -- sleep infinity` (hoặc cấu hình `vmIdleTimeout` trong `.wslconfig`) |
| Token tunnel suýt bị lộ | Token có quyền chạy tunnel của tài khoản | Chỉ lưu trong `.env`, thêm `.env` vào `.gitignore`, không chụp/ dán token ra ngoài |

**Kiến thức rút ra:** cách dùng Docker Compose để điều phối nhiều container trong một mạng nội bộ, gọi nhau bằng tên service; cơ chế Virtual Host của Nginx dựa trên header `Host`; Cloudflare Tunnel giúp public dịch vụ ra Internet có HTTPS mà không cần IP tĩnh hay mở cổng router.

---

# BÀI TẬP 2: XÂY DỰNG VÀ TÍCH HỢP API

## 2.1. Thiết kế API

- **Endpoint:** `GET https://web2.hungtienganh.id.vn/api/sinhvien`
- **Tham số:**
  - `sort` = `asc` | `desc` (mặc định `desc`)
  - `min` = số tiền tối thiểu (mặc định `0`)
  - `q` = tìm theo tên, không phân biệt hoa thường và dấu tiếng Việt
- **Thuật toán:** lọc theo `min` và `q` → sắp xếp theo `money` → tính thứ hạng, phần trăm so với tổng, xếp loại (A ≥ 500, B ≥ 200, C còn lại) → thống kê tổng, trung bình, max, min. Tham số sai trả `ok: 0` và HTTP 400.

Ví dụ phản hồi `GET /api/sinhvien?sort=desc&min=400`:

```json
{
  "ok": 1,
  "msg": "thành công",
  "dssv": [
    {"rank": 1, "name": "Lan",   "money": 780, "percent": 44.7, "xeploai": "A"},
    {"rank": 2, "name": "Tuấn",  "money": 510, "percent": 29.2, "xeploai": "A"},
    {"rank": 3, "name": "David", "money": 456, "percent": 26.1, "xeploai": "B"}
  ],
  "thongke": {"soluong": 3, "tong": 1746, "trungbinh": 582, "max": 780, "min": 456}
}
```

## 2.2. Xây dựng flow trong Node-RED

Flow gồm 3 node: **http in** (`GET /api/sinhvien`) → **function** (xử lý) → **http response**.
Flow có sẵn trong `nodered/data/flows.json`; hoặc import thủ công: *Menu → Import → dán nội dung file → Deploy*.

Mã node function (rút gọn, đầy đủ ở [nodered/function_xuly.js](nodered/function_xuly.js)):

```javascript
const q = msg.req.query || {};
const sort = (q.sort || 'desc').toLowerCase();
const min = q.min ? Number(q.min) : 0;

let ds = data.filter(sv => sv.money >= min && boDau(sv.name).includes(tuKhoa));
ds.sort((a, b) => sort === 'asc' ? a.money - b.money : b.money - a.money);

const tong = ds.reduce((s, sv) => s + sv.money, 0);
const dssv = ds.map((sv, i) => ({
    rank: i + 1, name: sv.name, money: sv.money,
    percent: Math.round(sv.money * 1000 / tong) / 10,
    xeploai: sv.money >= 500 ? 'A' : (sv.money >= 200 ? 'B' : 'C')
}));
msg.payload = { ok: 1, msg: 'thành công', dssv, thongke: {...} };
return msg;
```

![Flow Node-RED](images/11_nodered_flow.png)
![Code node function](images/12_nodered_function.png)

### Bảo vệ trình soạn Node-RED

`nodered.hungtienganh.id.vn` công khai trên Internet nên trình soạn được bật `adminAuth` trong `nodered/data/settings.js`;
mật khẩu chỉ lưu dạng hash bcrypt, truyền qua biến môi trường `NODERED_ADMIN_HASH`. Gọi `/flows` khi chưa đăng nhập trả **401**,
còn `/api/sinhvien` vẫn công khai.

```javascript
adminAuth: process.env.NODERED_ADMIN_HASH ? {
    type: 'credentials',
    users: [{ username: 'admin', password: process.env.NODERED_ADMIN_HASH, permissions: '*' }]
} : undefined,
```

## 2.3. Định tuyến API qua Nginx Reverse Proxy

```nginx
server {
    listen 80;
    server_name web2.hungtienganh.id.vn;
    root /usr/share/nginx/site2;

    location /api/ {
        proxy_pass http://nodered:1880/api/;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $http_x_forwarded_proto;
    }
}
```

**Vì sao không lỗi CORS / Mixed Content:** trang web và API cùng nằm trên `https://web2.hungtienganh.id.vn` (cùng scheme, host, port), nên trình duyệt coi là *same-origin* → không cần header CORS. JavaScript gọi bằng đường dẫn tương đối `/api/sinhvien` nên luôn dùng HTTPS giống trang → không có Mixed Content. Node-RED (cổng 1880) không bị mở trực tiếp ra ngoài.

![API trả JSON trên trình duyệt](images/13_api_json.png)

## 2.4. Tích hợp Frontend (fetch API)

```javascript
async function goiApi() {
  const params = new URLSearchParams(new FormData($('f')));
  const res  = await fetch('/api/sinhvien?' + params);
  const data = await res.json();
  if (!data.ok) { /* hiển thị lỗi */ return; }
  $('tbody').innerHTML = data.dssv.map(sv => `
    <tr><td>${sv.rank}</td><td>${esc(sv.name)}</td><td>${sv.money}</td>
        <td>${sv.percent}%</td><td>${sv.xeploai}</td></tr>`).join('');
}
```

![Website 2 hiển thị dữ liệu](images/08_web2.png)
![Tìm theo tên (q=tuan)](images/14_web2_result.png)
![Lọc min=300, sắp xếp tăng dần](images/15_web2_filter.png)
Kiểm tra trong công cụ nhà phát triển khi mở `https://web2.hungtienganh.id.vn/?min=300&sort=asc`: Console **không có lỗi**; tab Network chỉ có 2 yêu cầu, cả hai đều HTTPS, cùng tên miền `web2.hungtienganh.id.vn` và trả `200` (trang HTML và `GET /api/sinhvien?q=&min=300&sort=asc`). Như vậy không có lỗi CORS hay Mixed Content.

Trang cũng đọc bộ lọc từ URL, ví dụ `https://web2.hungtienganh.id.vn/?min=300&sort=asc` sẽ tự điền form và gọi API tương ứng.

## 2.5. Tổng kết và bài học kinh nghiệm (Bài 2)

| Vấn đề gặp phải | Nguyên nhân | Cách giải quyết |
|---|---|---|
| Gọi `?q=TUẤN` bằng curl trả danh sách rỗng | curl gửi ký tự có dấu chưa mã hoá URL | Mã hoá bằng `URLSearchParams` / `encodeURIComponent`; trình duyệt và web2 đã làm sẵn (`?q=TU%E1%BA%A4N` trả đúng Tuấn) |
| Trình soạn Node-RED công khai qua nodered.*, ai cũng sửa được flow | Node-RED mặc định không yêu cầu đăng nhập | Bật `adminAuth`, mật khẩu băm bcrypt qua biến môi trường; chưa đăng nhập trả 401 |
| Không đăng nhập được Node-RED | Mật khẩu sinh ngẫu nhiên lẫn hoa/thường/số, gõ nhầm | Đối chiếu bằng `bcrypt.compareSync` (cấu hình đúng), đổi sang mật khẩu dễ gõ, vẫn lưu dạng hash |
| Tham số sai có thể cho kết quả khó hiểu | `Number("abc")` là NaN, so sánh luôn sai | Kiểm tra đầu vào, trả `ok: 0` và HTTP 400 kèm thông báo |
| Cần mở sẵn trang đã lọc để chụp minh chứng | Form chỉ lấy giá trị mặc định khi tải trang | Đọc `location.search` và điền vào form trước khi gọi API |

**Kiến thức rút ra:** xây dựng REST API bằng mô hình luồng của Node-RED; vai trò của reverse proxy trong việc gom nhiều dịch vụ về chung một origin; chính sách Same-Origin, CORS và Mixed Content của trình duyệt; dùng `fetch` + `async/await` để lấy JSON và render DOM.
