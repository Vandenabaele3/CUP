module.exports = {
  apps: [{
    name: 'cup-api',
    script: 'server/index.ts',
    cwd: '/home/admin/webapp',
    interpreter: './node_modules/.bin/ts-node',
    interpreter_args: '--transpile-only --project tsconfig.run.json',
    env: {
      NODE_ENV: 'production',
      PORT: 3001,
      NODE_OPTIONS: '-r dotenv/config',
      DOTENV_CONFIG_PATH: '/home/admin/webapp/.env'
    }
  }]
}
