module.exports = {
  apps: [{
    name: 'guardian-backend',
    cwd: '/opt/guardian-backend',
    script: 'dist/index.js',
    instances: 1,
    exec_mode: 'fork',
    watch: false,
    autorestart: true,
    max_restarts: 20,
    restart_delay: 3000,
    time: true,
    env: {
      NODE_ENV: 'production',
      PORT: '7000',

      JWT_SECRET: 'cambia-esto-por-un-secreto-largo',

      // MISMO DSN que probaste con psql
      DB_URL: 'postgres://guardian:Gormm01.@127.0.0.1:5432/guardian?sslmode=disable',
      DATABASE_URL: 'postgres://guardian:Gormm01.@127.0.0.1:5432/guardian?sslmode=disable',

      // Fallback PG*
      PGHOST: '127.0.0.1',
      PGPORT: '5432',
      PGUSER: 'guardian',
      PGPASSWORD: 'Gormm01.',
      PGDATABASE: 'guardian',
      PGSSLMODE: 'disable'
    },
    error_file: '/var/log/pm2/guardian-backend.err.log',
    out_file:   '/var/log/pm2/guardian-backend.out.log',
    merge_logs: true
  }]
}
