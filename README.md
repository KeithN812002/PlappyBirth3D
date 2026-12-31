# Bói Cá Vượt Sông

Game chim bay 3D chủ đề Tết, có bảng xếp hạng lưu trong Postgres.

## Đưa lên mạng: Neon + Render

1. **Neon** (https://console.neon.tech): tạo project, chọn vùng *AWS Asia Pacific (Singapore)*. Bấm **Connect**, bật **Connection pooling**, chép chuỗi `postgresql://…`. Chuỗi này có mật khẩu: chỉ dán vào Render, không gửi qua chat, không ghi vào mã nguồn.
2. **Git**: đưa cả thư mục này lên một repo GitHub, GitLab hoặc Bitbucket. Tệp `render.yaml` phải nằm ở gốc repo.
3. **Render** (https://dashboard.render.com): **New > Blueprint**, bấm **Connect** cạnh repo. Render hỏi `DATABASE_URL`, dán chuỗi của Neon vào. Bấm **Deploy Blueprint**.
4. Mở địa chỉ `https://….onrender.com`. Máy chủ tự tạo bảng `scores` ở lần chạy đầu.

Đổi `DATABASE_URL` sau này: vào service, mục **Environment**, sửa rồi chọn **Save and deploy**.

Gói miễn phí của Render ngủ sau 15 phút không có ai truy cập, lần mở kế tiếp chờ khoảng một phút.

## Chạy trên máy

```bash
npm install
npm start                                   # http://localhost:3000, chưa lưu điểm
DATABASE_URL="postgresql://…" npm start     # có lưu điểm (PowerShell: $env:DATABASE_URL="…"; npm start)
```

Mở thẳng `index.html` vẫn chơi được, khi đó điểm chỉ lưu trên máy.

## Cách lái

Máy tính: `Space` vỗ cánh, `←` `→` lái. Điện thoại: chạm để vỗ cánh, nghiêng máy để lái; iPhone và một số bản Chrome hỏi quyền cảm biến ở lần bấm **Bay thôi** đầu tiên. Không có cảm biến, bị từ chối quyền, hoặc chọn **Lái: chạm** thì chạm lệch trái hoặc phải để lái. Cảm biến chỉ chạy trên địa chỉ `https`. Độ nhạy nằm ở đầu `tilt.js`.

## Luật

| Việc | Giá trị |
| --- | --- |
| Qua một khung | 1 điểm |
| Đồng xu | 10đ, không cộng vào điểm |
| Túi xu, xuất hiện mỗi 100 điểm | 500đ |
| Pháo hoa mừng | mỗi 500 điểm |
| Xếp hạng | theo điểm; bằng điểm thì ai nhiều tiền xu hơn đứng trên |
| Số mạng | 1 |

Sửa các số này ở đầu `game.js` **và** đầu `server.js`.

## Quản lý bảng điểm

Mỗi tên giữ một điểm cao nhất ở mỗi mức chơi. Ai gõ cùng một tên thì chung một dòng. Chạy trong SQL Editor của Neon:

```sql
-- xem điểm mới nhất
select created_at, name, mode, score, money, seconds from scores order by created_at desc limit 50;
-- xóa một tên
delete from scores where name_key = lower('Tên cần xóa');
```

## Mức độ tin cậy của điểm

Máy chủ tự tính điểm và tiền từ số khung, số xu, số túi; mỗi lượt có một vé ký dùng một lần, và điểm phải khớp với thời gian đã trôi qua. Người biết lập trình vẫn có thể gửi điểm giả nằm trong các giới hạn đó. Đừng dùng bảng này để trả tiền thật.
