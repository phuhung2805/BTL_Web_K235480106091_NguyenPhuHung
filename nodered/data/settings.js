// Cấu hình Node-RED cho BTL. Editor được bảo vệ bằng mật khẩu (hash lấy từ biến môi trường),
// còn các endpoint HTTP (/api/...) vẫn công khai để website gọi được.
module.exports = {
    uiPort: process.env.PORT || 1880,
    flowFile: 'flows.json',
    flowFilePretty: true,
    credentialSecret: false,

    adminAuth: process.env.NODERED_ADMIN_HASH ? {
        type: 'credentials',
        users: [{
            username: 'admin',
            password: process.env.NODERED_ADMIN_HASH,
            permissions: '*'
        }]
    } : undefined,

    functionExternalModules: false,
    functionGlobalContext: {},
    exportGlobalContextKeys: false,

    logging: {
        console: { level: 'info', metrics: false, audit: false }
    },

    editorTheme: {
        projects: { enabled: false },
        page: { title: 'Node-RED | BTL K235480106091 Nguyễn Phú Hưng' },
        header: { title: 'BTL Web - K235480106091 Nguyễn Phú Hưng' }
    }
};
