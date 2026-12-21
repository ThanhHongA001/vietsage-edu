function initDb() {
    // Import lớp quản lý kết nối MongoDB.
    const Database = require('../dbs/init.mongoodb_lv1');
    // getInstance() tạo đúng một Database instance và bắt đầu kết nối.
    Database.getInstance();

    // Import hàm theo dõi số kết nối và CPU của process.
    const { checkOVerload } = require('../helper/check.connect');
    // Khởi động bộ kiểm tra định kỳ; hàm này tạo một timer nền.
    checkOVerload();
}

// Export để app.js gọi trong giai đoạn khởi tạo ứng dụng.
module.exports = initDb;
 
