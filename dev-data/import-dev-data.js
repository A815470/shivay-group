const fs = require('fs');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config({ path: `${__dirname}/../config.env` });

const Property = require('../models/propertyModel');
const ConstructionService = require('../models/constructionServiceModel');

const DB = process.env.DATABASE;

mongoose.connect(DB).then(() => console.log('DB connection successful!'));

const properties = JSON.parse(
  fs.readFileSync(`${__dirname}/properties.json`, 'utf-8')
);
const services = JSON.parse(
  fs.readFileSync(`${__dirname}/services.json`, 'utf-8')
);

const importData = async () => {
  try {
    await Property.create(properties);
    await ConstructionService.create(services);
    console.log('Data successfully loaded!');
  } catch (err) {
    console.log(err);
  }
  process.exit();
};

const deleteData = async () => {
  try {
    await Property.deleteMany();
    await ConstructionService.deleteMany();
    console.log('Data successfully deleted!');
  } catch (err) {
    console.log(err);
  }
  process.exit();
};

if (process.argv[2] === '--import') {
  importData();
} else if (process.argv[2] === '--delete') {
  deleteData();
} else {
  console.log('Please use --import or --delete');
  process.exit();
}
