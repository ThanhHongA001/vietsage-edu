function handlingError(app) {
    // Error-handling middleware phải có đủ 4 tham số để Express nhận diện.
    app.use((err, req, res, next) => {
        // Ghi lỗi ở server để debug; không trả stack trace cho client production.
        console.error(err);
        // Trả response lỗi chung, tránh làm lộ chi tiết nội bộ.
        res.status(500).json({ message: 'Internal Server Error' });
    });
}

// Export hàm đăng ký error middleware cho app.js.
module.exports = handlingError;
