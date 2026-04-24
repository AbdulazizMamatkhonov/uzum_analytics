const proxyList = [
  {
    host: "proxy1.example.com",
    port: 8080,
    auth: {
      username: "user1",
      password: "pass1",
    },
  },
  {
    host: "proxy2.example.com",
    port: 8080,
    auth: {
      username: "user2",
      password: "pass2",
    },
  },
  // Add more proxies as needed
];

let currentProxyIndex = 0;

const getNextProxy = () => {
  const proxy = proxyList[currentProxyIndex];
  currentProxyIndex = (currentProxyIndex + 1) % proxyList.length;
  return proxy;
};

const getCurrentProxy = () => {
  return proxyList[currentProxyIndex];
};

module.exports = {
  getNextProxy,
  getCurrentProxy,
  proxyList,
};
