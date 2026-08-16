const ConstructionService = require('../models/constructionServiceModel');
const factory = require('./handlerFactory');

exports.getAllServices = factory.getAll(ConstructionService);
exports.getService = factory.getOne(ConstructionService);
exports.createService = factory.createOne(ConstructionService);
exports.updateService = factory.updateOne(ConstructionService);
exports.deleteService = factory.deleteOne(ConstructionService);
