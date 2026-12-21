'use strict';

// Đọc trạng thái connection pool hiện tại của Mongoose.
const mongoose = require('mongoose');
// Module os cung cấp số lõi CPU để đặt ngưỡng cảnh báo.
const os = require('node:os');
// Chu kỳ giữa hai lần kiểm tra sức khỏe process.
const CHECK_INTERVAL_MS = 5000;

// Trả về số lượng đối tượng kết nối Mongoose hiện tại
const countConnect = () => {
    // connections.length là số connection object Mongoose đang quản lý.
    const numConnections = mongoose.connections.length; // Lấy số lượng kết nối hiện tại

    // Trả về số để caller tự quyết định cách hiển thị hoặc ghi metric.
    return numConnections;
}

// Theo dõi tình trạng quá tải dựa trên số connection và số lõi CPU.
const checkOVerload = () => {
    // setInterval giữ việc kiểm tra chạy nền trong suốt vòng đời server.
    setInterval(() => {
        // Đọc lại số connection tại mỗi chu kỳ, không dùng giá trị cũ.
        const numConnections = mongoose.connections.length;
        // Số lõi giúp đặt ngưỡng tương đối theo máy đang chạy.
        const numCores = os.cpus().length;
        // const memoryUsage = process.memoryUsage().rss;

        // Nếu connection vượt quá hai lần số lõi, ghi cảnh báo để điều tra.
        const maxConnections = numCores * 2;

        // Hai dòng log chi tiết đang tắt để terminal không bị lặp log mỗi 5 giây.
        // console.log(`Active connections:: ${numConnections}`);
        // console.log(`memoryUsage:: ${memoryUsage / 1024 / 1024} MB`);
        
        if (numConnections > maxConnections) {
            console.log('Server overload detected!');
            console.warn(`Overload detected: ${numConnections} connections`);
        }
    }, CHECK_INTERVAL_MS); // Kiểm tra lại sau mỗi 5 giây.
};

// Export các hàm tiện ích cho init_db.js và các module theo dõi khác.
module.exports = {
    countConnect,
    checkOVerload

}
