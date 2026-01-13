// ===== GENEL AYARLAR VE KAYITLAR =====
let currentLevel = parseInt(localStorage.getItem("doodleLevel")) || 1;
let totalCoinsBank = parseInt(localStorage.getItem("doodleCoinsBank")) || 0;
let soundSettings = JSON.parse(localStorage.getItem("doodleSound")) || { music: true, sfx: true };

// ===== GİRİŞ MENÜSÜ =====
class MainMenu extends Phaser.Scene {
    constructor() { super("MainMenu"); }

    preload() {
        // SES DOSYALARI (Buradaki yollar gerçek dosyaların olmalı)
        // this.load.audio('bgMusic', 'assets/background_music.mp3');
        // this.load.audio('jump', 'assets/jump.wav');
        // this.load.audio('coin', 'assets/coin.wav');
        // this.load.audio('death', 'assets/death.wav');
    }

    create() {
        this.add.text(240, 150, "SOUND JUMP", { fontSize: "48px", fill: "#ffd700", fontStyle: "bold" }).setOrigin(0.5);
        this.add.text(240, 220, "Bölüm: " + currentLevel, { fontSize: "28px", fill: "#00ff88" }).setOrigin(0.5);

        // OYNA BUTONU
        this.add.text(240, 350, "BÖLÜME BAŞLA", { backgroundColor: "#0088ff", padding: 15, fontSize: "24px" })
            .setOrigin(0.5).setInteractive().on('pointerdown', () => this.scene.start("GameScene"));

        // AYARLAR PANELİ
        this.createSettings();

        // Müzik Başlatma (Eğer açıksa)
        if (soundSettings.music && !this.sound.get('bgMusic')) {
            // this.sound.play('bgMusic', { loop: true, volume: 0.5 });
        }
    }

    createSettings() {
        this.add.text(240, 450, "--- AYARLAR ---", { fontSize: "20px", fill: "#aaa" }).setOrigin(0.5);

        // Müzik Aç/Kapat
        let musicBtn = this.add.text(240, 500, `Müzik: ${soundSettings.music ? 'AÇIK' : 'KAPALI'}`, { backgroundColor: "#333", padding: 10 })
            .setOrigin(0.5).setInteractive().on('pointerdown', () => {
                soundSettings.music = !soundSettings.music;
                musicBtn.setText(`Müzik: ${soundSettings.music ? 'AÇIK' : 'KAPALI'}`);
                this.updateSoundSettings();
                // if (soundSettings.music) this.sound.play('bgMusic', { loop: true }); else this.sound.stopByKey('bgMusic');
            });

        // SFX Aç/Kapat
        let sfxBtn = this.add.text(240, 560, `Efektler: ${soundSettings.sfx ? 'AÇIK' : 'KAPALI'}`, { backgroundColor: "#333", padding: 10 })
            .setOrigin(0.5).setInteractive().on('pointerdown', () => {
                soundSettings.sfx = !soundSettings.sfx;
                sfxBtn.setText(`Efektler: ${soundSettings.sfx ? 'AÇIK' : 'KAPALI'}`);
                this.updateSoundSettings();
            });
    }

    updateSoundSettings() {
        localStorage.setItem("doodleSound", JSON.stringify(soundSettings));
    }
}

// ===== OYUN SAHNESİ =====
class GameScene extends Phaser.Scene {
    constructor() { super("GameScene"); }

    create() {
        this.targetCoins = currentLevel * 5 + 5;
        this.totalPlatformsInLevel = currentLevel * 10 + 20;
        this.platformsCreated = 0;
        this.sessionCoins = 0;
        this.highestY = 700;
        this.gameOver = false;
        this.levelComplete = false;

        // Görseller
        this.textures.generate("player", { data: ["111", "111", "111"], pixelWidth: 10 });
        this.textures.generate("platform", { data: ["11111111"], pixelWidth: 16, pixelHeight: 12 });
        this.textures.generate("coin", { data: ["222", "222", "222"], pixelWidth: 6, pixelHeight: 6 });

        this.particles = this.add.particles(0, 0, "player", { speed: 100, scale: { start: 0.5, end: 0 }, lifespan: 300, emitting: false });
        this.platforms = this.physics.add.group({ allowGravity: false, immovable: true });
        this.coins = this.physics.add.group({ allowGravity: false, immovable: true });

        this.createPlatform(240, 650, "normal");
        for (let i = 1; i < 10; i++) { this.spawnRandomPlatform(650 - i * 105); }

        this.player = this.physics.add.sprite(240, 550, "player");
        this.player.body.checkCollision.up = true;

        // Çarpışmalar
        this.physics.add.collider(this.player, this.platforms, (p, plat) => {
            if (!this.gameOver && p.body.touching.down) {
                if (plat.type === "moving") { this.handleDeath(); return; }
                if (plat.type === "cloud") { plat.setImmovable(false); plat.body.setAllowGravity(true); }
            } else if (plat.type === "moving") this.handleDeath();
        });

        // Altın Toplama ve Ses
        this.physics.add.overlap(this.player, this.coins, (p, coin) => {
            coin.destroy();
            this.sessionCoins++;
            if (soundSettings.sfx) { /* this.sound.play('coin'); */ }
            this.coinText.setText(`Hedef: ${this.sessionCoins}/${this.targetCoins}`);
            if (this.sessionCoins >= this.targetCoins) this.completeLevel();
        });

        this.cursors = this.input.keyboard.createCursorKeys();
        this.spaceBar = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
        this.input.on("pointerdown", () => this.handleJump());

        this.coinText = this.add.text(20, 20, `Hedef: ${this.sessionCoins}/${this.targetCoins}`, { fontSize: "24px", fill: "#ffd700", fontStyle: "bold" }).setScrollFactor(0);
        this.add.text(400, 20, "GERİ", { backgroundColor: "#333", padding: 5 }).setInteractive().setScrollFactor(0)
            .on('pointerdown', () => this.scene.start("MainMenu"));
    }

    update() {
        if (this.gameOver || this.levelComplete) return;

        if (this.cursors.left.isDown) this.player.setVelocityX(-350);
        else if (this.cursors.right.isDown) this.player.setVelocityX(350);
        else this.player.setVelocityX(0);

        if (Phaser.Input.Keyboard.JustDown(this.cursors.up) || Phaser.Input.Keyboard.JustDown(this.spaceBar)) this.handleJump();

        if (this.player.x < 0) this.player.x = 480;
        if (this.player.x > 480) this.player.x = 0;

        if (this.player.y < 350) {
            let diff = 350 - this.player.y;
            this.player.y = 350;
            [this.platforms, this.coins].forEach(group => {
                group.children.iterate(child => {
                    if (child) { child.y += diff; if (child.y > 750) child.destroy(); }
                });
            });
            if (this.platforms.countActive() < 12 && this.platformsCreated < this.totalPlatformsInLevel) {
                this.spawnRandomPlatform(this.highestY - 105);
            }
        }

        this.platforms.children.iterate(p => {
            if (p && p.type === "moving") {
                let moveSpeed = 160 + (currentLevel * 5);
                if (p.x <= 50) p.body.velocity.x = moveSpeed;
                else if (p.x >= 430) p.body.velocity.x = -moveSpeed;
            }
        });

        if (this.player.y > 750) this.handleDeath();
    }

    handleJump() {
        this.player.setVelocityY(-650);
        this.particles.emitParticleAt(this.player.x, this.player.y + 10, 5);
        if (soundSettings.sfx) { /* this.sound.play('jump'); */ }
    }

    completeLevel() {
        if (this.levelComplete) return;
        this.levelComplete = true;
        currentLevel++;
        localStorage.setItem("doodleLevel", currentLevel);
        this.add.text(240, 350, "BÖLÜM GEÇİLDİ!", { fontSize: "32px", fill: "#0f0", backgroundColor: "#000" }).setOrigin(0.5).setScrollFactor(0);
        this.time.delayedCall(2000, () => this.scene.start("MainMenu"));
    }

    handleDeath() {
        if (this.gameOver || this.levelComplete) return;
        this.gameOver = true;
        if (soundSettings.sfx) { /* this.sound.play('death'); */ }
        this.cameras.main.shake(500, 0.05);
        this.add.text(240, 350, "TEKRAR DENE", { fontSize: "32px", fill: "#f00", backgroundColor: "#000" }).setOrigin(0.5).setScrollFactor(0);
        this.time.delayedCall(2000, () => this.scene.start("MainMenu"));
    }

    spawnRandomPlatform(y) {
        this.platformsCreated++;
        let rand = Math.random();
        let moveChance = Math.max(0.3, 0.7 - (currentLevel * 0.05));
        let type = rand > moveChance ? "moving" : (rand > 0.3 ? "cloud" : "normal");
        let x = Phaser.Math.Between(60, 420);
        this.createPlatform(x, y, type);
        if (Math.random() > 0.4) { this.coins.create(x, y - 30, "coin").setTint(0xffd700); }
    }

    createPlatform(x, y, type) {
        let plat = this.platforms.create(x, y, "platform");
        plat.type = type;
        if (type === "moving") { plat.setTint(0xff0088); plat.body.setVelocityX(160); }
        else if (type === "cloud") plat.setTint(0x00ffff);
        this.highestY = Math.min(this.highestY, y);
    }
}

const config = {
    type: Phaser.AUTO,
    width: 480,
    height: 700,
    backgroundColor: "#111",
    physics: { default: "arcade", arcade: { gravity: { y: 1400 }, debug: false } },
    scene: [MainMenu, GameScene]
};
new Phaser.Game(config);