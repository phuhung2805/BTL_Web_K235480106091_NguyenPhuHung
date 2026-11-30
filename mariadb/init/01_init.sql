-- Tự chạy lần đầu khi container mariadb khởi tạo
CREATE TABLE IF NOT EXISTS sinhvien (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  money INT NOT NULL DEFAULT 0
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO sinhvien (name, money) VALUES
('Cốp', 123), ('David', 456), ('Lan', 780), ('Minh', 95), ('Hoa', 320);
