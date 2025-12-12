const axios = require('axios');

// Create axios instance for inter-service communication
const createApiClient = (baseURL) => {
  return axios.create({
    baseURL,
    timeout: 10000,
    headers: {
      'Content-Type': 'application/json'
    }
  });
};

// API Clients for each service
const authServiceClient = createApiClient(process.env.AUTH_SERVICE_URL);
const restaurantServiceClient = createApiClient(process.env.RESTAURANT_SERVICE_URL);
const distributorServiceClient = createApiClient(process.env.DISTRIBUTOR_SERVICE_URL);
const farmerServiceClient = createApiClient(process.env.FARMER_SERVICE_URL);

module.exports = {
  authServiceClient,
  restaurantServiceClient,
  distributorServiceClient,
  farmerServiceClient,
  createApiClient
};