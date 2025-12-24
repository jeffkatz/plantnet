import fs from 'fs';
const startTimeStr = fs.readFileSync('start_time.txt', 'utf8').trim();
const startTime = new Date(startTimeStr);
const now = new Date();
const elapsedMs = now - startTime;
const elapsedMins = Math.floor(elapsedMs / (1000 * 60));

if (elapsedMins < 60) {
    console.log('CONTINUE WORKING');
} else {
    console.log('60 MINUTES ELAPSED – YOU MAY STOP');
}
console.log(`Elapsed time: ${elapsedMins} minutes.`);
