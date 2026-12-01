# Vietnam Travel

Website giới thiệu bài viết theo mẫu Illustrator đã cung cấp. Trang chủ có bài nổi bật, danh sách bài, mục Xu hướng và gợi ý chuyến đi. Mỗi bài có địa chỉ riêng, ảnh bìa và ảnh trong bài.

## Mở website

Chạy `npm run build` từ thư mục dự án để tạo `dist/`, sau đó mở `dist/index.html` trong trình duyệt. Để xem hiệu ứng chuyển trang trên trình duyệt hỗ trợ View Transitions, chạy thêm lệnh xem trước.

```sh
npm run build
npm run preview
```

Lệnh xem trước mở website tại http://127.0.0.1:4173/. Bản build cần Node.js 22 trở lên. Lệnh xem trước dùng Python 3. Có thể đưa trực tiếp nội dung thư mục `dist/` lên một dịch vụ hosting tĩnh.

## Thêm bài

1. Sao chép một bài trong `content/`, chẳng hạn `lang-lua-van-phuc.json`. Tên tệp viết thường, không dấu, ngăn từ bằng dấu gạch nối. Tên này sẽ nằm trong đường dẫn của bài.
2. Chọn `section` là `stories` cho bài thường, `trips` cho gợi ý chuyến đi, hoặc `featured` cho bài nổi bật. Trang chủ có một bài nổi bật. Dùng `order` để xếp bài và thêm `trend` dạng số nếu muốn đưa bài vào mục Xu hướng.
3. Đặt ảnh trong `public/images/`. Điền tên tệp, mô tả `alt`, chú thích, kích thước ảnh và nguồn nếu có. Trong `body`, lần lượt thêm các khối `p`, `heading`, `image` hoặc `gallery` gồm hai ảnh. Dùng `related` để trỏ tới các bài đã có.
4. Chạy `npm run build`. Bản build sẽ dừng và báo tên bài nếu thiếu ảnh, trỏ sai bài liên quan hoặc có cấu trúc bắt buộc chưa hợp lệ.

Các mã `topics` hiện có: `diem-den`, `dong-chay`, `truyen-thong`, `am-thuc`.

### Soạn nháp với AI

Gửi cho AI một tệp JSON bài mẫu, ghi chú nội dung, danh sách ảnh và nguồn bạn muốn dùng. Có thể dùng yêu cầu sau.

> Viết bản nháp bài tiếng Việt theo đúng cấu trúc JSON đính kèm. Dùng tiêu đề, đoạn dẫn, đề mục và đoạn văn theo tư liệu tôi cung cấp. Chèn ảnh tôi liệt kê với đúng tên tệp, mô tả alt, chú thích và ghi công. Chỉ dùng địa danh, nhân vật, ngày tháng và chi tiết có nguồn. Nếu thiếu dữ kiện, bỏ chi tiết đó và ghi riêng phần cần xác nhận. Trả lại JSON để tôi duyệt trước khi thêm vào website.

## Nội dung và tài sản

Bản dựng dùng trang chủ desktop, trang bài desktop và trang chủ mobile từ bộ thiết kế Illustrator. Logo, biểu tượng và phần lớn ảnh lấy từ bộ thiết kế. Các ảnh tư liệu ngoài bộ thiết kế có ghi nguồn dưới ảnh. Hai tệp font Montserrat dùng giấy phép SIL OFL 1.1 kèm trong `public/fonts/`.

Cụm tour mở các bài giới thiệu chuyến đi. Trên điện thoại, vuốt ngang để xem các tour. Khung Bình luận và vị trí ADS hiển thị nội dung mẫu từ thiết kế. Đăng nhập, đăng ký và viết bài được hiển thị theo mẫu ở trạng thái chưa khả dụng. Số điện thoại tại chân trang dùng định dạng che số của bản final.
