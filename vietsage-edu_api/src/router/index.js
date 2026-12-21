'use strict'

// Express Router gom các nhóm route cấp ứng dụng.
const express = require('express')
const router = express.Router()

// Mọi route trong access router sẽ có tiền tố /v1/api.
router.use('/v1/api', require('./access'))

// Route mẫu cũ được giữ lại làm tài liệu tham khảo, hiện không đăng ký.
// router.get('', (req, res, next) => {

    //     return res.status(200).json({
    //         message: 'Welcome to the API',          // Thông báo chào mừng
    //     });
// });

// Export router để app.js gắn vào app bằng app.use().
module.exports = router
