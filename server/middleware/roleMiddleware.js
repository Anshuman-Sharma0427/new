const authorizeRoles = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.userRole)) {
            return res.status(403).json({
                message: 'You are not authorized to access this resource'
            });
        }

        next();
    };
};

module.exports = authorizeRoles;