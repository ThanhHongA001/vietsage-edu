function initRoute(app) {
    // Route GET mẫu ở root; dùng để kiểm tra server và response compression.
    app.get('/', (req, res) => {
        // Chuỗi lặp tạo payload lớn để dễ quan sát header Content-Encoding.
        const strCompression = 'hello world'; // Chuỗi mẫu dùng để tạo dữ liệu phản hồi lớn

        // Trả JSON với status 200 cho client.
        return res.status(200).json({
            message: 'Welcome to the API',          // Thông báo chào mừng
            metadata: strCompression.repeat(100000) // Lặp chuỗi để kiểm tra hiệu quả nén
        });
    });
}

// Export hàm để app.js có thể đăng ký route khi cần bật module này.
module.exports = initRoute;
