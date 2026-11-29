const cron = require("node-cron");

cron.schedule("* * * * * ", () => {
  console.log("Hello " + new Date());
});
