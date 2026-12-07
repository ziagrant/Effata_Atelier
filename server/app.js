const path = require('node:path');
const express = require('express');

const app = express();

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use('/api/payfast', require('./payfastRoute'));
app.use(express.static(path.join(__dirname, '..', 'client')));

module.exports = app;