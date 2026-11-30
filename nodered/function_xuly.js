// Mã nguồn của node "function" trong Node-RED (đã nhúng sẵn trong nodered/data/flows.json)
// Endpoint: GET /api/sinhvien?sort=desc&min=0&q=
// Thuật toán tự thiết kế:
//   1. Lọc theo số tiền tối thiểu (min) và theo tên (q, không phân biệt hoa thường/dấu)
//   2. Sắp xếp theo money tăng/giảm (sort=asc|desc)
//   3. Tính thứ hạng, % so với tổng, xếp loại (A >= 500, B >= 200, còn lại C)
//   4. Thống kê: tổng, trung bình, lớn nhất, nhỏ nhất

const data = [
    { name: 'Cốp',   money: 123 },
    { name: 'David', money: 456 },
    { name: 'Lan',   money: 780 },
    { name: 'Minh',  money: 95  },
    { name: 'Hoa',   money: 320 },
    { name: 'Tuấn',  money: 510 }
];

const q = msg.req.query || {};
const sort = (q.sort || 'desc').toLowerCase();
const min = q.min === undefined || q.min === '' ? 0 : Number(q.min);
const boDau = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const tuKhoa = boDau(q.q || '');

msg.headers = { 'Content-Type': 'application/json; charset=utf-8' };

if (Number.isNaN(min) || min < 0) {
    msg.statusCode = 400;
    msg.payload = { ok: 0, msg: 'Tham số min không hợp lệ', dssv: [] };
    return msg;
}
if (sort !== 'asc' && sort !== 'desc') {
    msg.statusCode = 400;
    msg.payload = { ok: 0, msg: 'Tham số sort chỉ nhận asc hoặc desc', dssv: [] };
    return msg;
}

let ds = data.filter(sv => sv.money >= min && boDau(sv.name).includes(tuKhoa));
ds.sort((a, b) => sort === 'asc' ? a.money - b.money : b.money - a.money);

const tong = ds.reduce((s, sv) => s + sv.money, 0);
const dssv = ds.map((sv, i) => ({
    rank: i + 1,
    name: sv.name,
    money: sv.money,
    percent: tong ? Math.round(sv.money * 1000 / tong) / 10 : 0,
    xeploai: sv.money >= 500 ? 'A' : (sv.money >= 200 ? 'B' : 'C')
}));

msg.statusCode = 200;
msg.payload = {
    ok: 1,
    msg: 'thành công',
    dssv: dssv,
    thongke: {
        soluong: dssv.length,
        tong: tong,
        trungbinh: dssv.length ? Math.round(tong / dssv.length) : 0,
        max: dssv.length ? Math.max(...dssv.map(s => s.money)) : 0,
        min: dssv.length ? Math.min(...dssv.map(s => s.money)) : 0
    },
    thoigian: new Date().toISOString()
};
return msg;
