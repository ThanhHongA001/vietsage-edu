// Morgan ghi lại method, URL, status và thời gian xử lý của mỗi HTTP request.
const morgan = require('morgan');

// Helmet thêm các HTTP security header phổ biến cho response.
const helmet = require('helmet');

// Compression nén response nếu client hỗ trợ và response đủ lớn.
const compression = require('compression');
// Express cung cấp middleware JSON để parse request body có Content-Type: application/json.
const express = require('express');

function initMiddleware(app) {
    // Ghi log dạng dev, phù hợp khi phát triển local.
    app.use(morgan('dev'));
    // Các format khác có thể bật thay cho dev khi cần log chi tiết hoặc ngắn hơn.
    // app.use(morgan('combined'));
    // app.use(morgan('common'));
    // app.use(morgan('short'));
    // app.use(morgan('tiny'));

    // Thêm security headers trước khi response được gửi về client.
    app.use(helmet());

    // Nén response để giảm bandwidth, đặc biệt với JSON lớn.
    app.use(compression());

    // Parse JSON body và gán object kết quả vào req.body.
    app.use(express.json());
}

// Export hàm khởi tạo để app.js truyền đối tượng Express vào.
module.exports = initMiddleware;
