const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { AppError } = require('../middlewares/errorMiddleware');

// Configure multer for memory storage
const multerStorage = multer.memoryStorage();

// File filter to accept only images
const multerFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image')) {
    cb(null, true);
  } else {
    cb(new AppError('Not an image! Please upload only images.', 400), false);
  }
};

// Configure multer
const upload = multer({
  storage: multerStorage,
  fileFilter: multerFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
});

// Resize and save image
const resizeImage = (folder) => {
  return async (req, res, next) => {
    try {
      if (!req.file) return next();

      // Generate unique filename
      const filename = `${folder}-${uuidv4()}-${Date.now()}.jpeg`;
      
      // Resize and process image
      await sharp(req.file.buffer)
        .resize(800, 800, {
          fit: 'cover',
          withoutEnlargement: true,
        })
        .toFormat('jpeg')
        .jpeg({ quality: 90 })
        .toFile(`public/img/${folder}/${filename}`);

      // Save filename to request for use in controller
      req.body.image = filename;
      next();
    } catch (err) {
      next(err);
    }
  };
};

// Delete image file
const deleteImage = (folder, filename) => {
  const imagePath = path.join(__dirname, `../../public/img/${folder}/${filename}`);
  const fs = require('fs');
  
  if (fs.existsSync(imagePath)) {
    fs.unlink(imagePath, (err) => {
      if (err) console.error('Error deleting image:', err);
    });
  }
};

module.exports = {
  upload,
  resizeImage,
  deleteImage,
};
