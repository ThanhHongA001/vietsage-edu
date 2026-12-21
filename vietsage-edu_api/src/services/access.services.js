'use strict';

// bcryptjs dùng để hash mật khẩu một chiều trước khi lưu database.
const bcrypt = require('bcryptjs');
// Model Shop cung cấp các thao tác find/create trên collection Shops.
const ShopModel = require('../model/vd.shop.model');

class AccessService {
    // Xử lý nghiệp vụ đăng ký shop; controller chỉ chịu trách nhiệm HTTP.
    signup = async (name, email, password) => {
        // Tìm shop theo email và lấy plain object để chỉ kiểm tra dữ liệu.
        const existingShop = await ShopModel.findOne({ email }).lean();

        if (existingShop) {
            // Không tạo bản ghi thứ hai khi email đã được đăng ký.
            return {
                code: 409,
                message: 'Shop already registered',
                status: 'error',
            };
        }

        // Salt rounds 10 tạo hash đủ an toàn cho ví dụ này mà vẫn có tốc độ hợp lý.
        const passwordHash = await bcrypt.hash(password, 10);
        // Tạo document mới bằng mật khẩu đã hash và vai trò mặc định.
        const newShop = await ShopModel.create({
            name,
            email,
            password: passwordHash,
            roles: ['SHOP'],
        });

        // Chỉ trả metadata cần thiết; tuyệt đối không trả passwordHash cho client.
        return {
            code: 201,
            message: 'Shop registered successfully',
            status: 'success',
            metadata: {
                shopId: newShop._id,
                name: newShop.name,
                email: newShop.email,
                status: newShop.status,
                roles: newShop.roles,
            },
        };
    };
}

// Export instance để controller gọi AccessService.signup(...).
module.exports = new AccessService();
