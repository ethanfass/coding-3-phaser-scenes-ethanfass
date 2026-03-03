import Phaser from "phaser";

export default class PreloadScene extends Phaser.Scene {
    private platforms!: Phaser.Physics.Arcade.StaticGroup;
    private player!: Phaser.Physics.Arcade.Sprite;
    private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
    private stars!: Phaser.Physics.Arcade.Group;
    private bombs!: Phaser.Physics.Arcade.Group;
    private gameOverText!: Phaser.GameObjects.Text;
    private restartKey!: Phaser.Input.Keyboard.Key;

    private score = 0;
    private scoreText!: Phaser.GameObjects.Text;
    private jumps = 0;

    private gameOver = false;

    constructor() {
        super("hello-world");
    }

    init() {
        this.score = 0;
        this.gameOver = false;
    }

    preload() {
        this.load.image("sky", "assets/img/sky.png");
        this.load.image("ground", "assets/img/platform.png");
        this.load.image("star", "assets/img/star.png");
        this.load.image("bomb", "assets/img/bomb.png");
        this.load.spritesheet("dude", "assets/img/dude.png", {
            frameWidth: 32,
            frameHeight: 48,
        });
    }

    create() {
        this.add.image(400, 300, "sky");

        // Platforms
        this.platforms = this.physics.add.staticGroup();

        const ground = this.platforms.create(
            400,
            568,
            "ground"
        ) as Phaser.Physics.Arcade.Sprite;
        ground.setScale(2).refreshBody();

        this.platforms.create(600, 400, "ground");
        this.platforms.create(50, 250, "ground");
        this.platforms.create(750, 220, "ground");

        // Player
        this.player = this.physics.add.sprite(100, 450, "dude");
        this.player.setBounce(0.2);
        this.player.setCollideWorldBounds(true);

        // Anims (only once)
        if (!this.anims.exists("left")) {
            this.anims.create({
                key: "left",
                frames: this.anims.generateFrameNumbers("dude", {
                    start: 0,
                    end: 3,
                }),
                frameRate: 10,
                repeat: -1,
            });

            this.anims.create({
                key: "turn",
                frames: [{ key: "dude", frame: 4 }],
                frameRate: 20,
            });

            this.anims.create({
                key: "right",
                frames: this.anims.generateFrameNumbers("dude", {
                    start: 5,
                    end: 8,
                }),
                frameRate: 10,
                repeat: -1,
            });
        }

        // Colliders
        this.physics.add.collider(this.player, this.platforms);

        // Input
        this.cursors = this.input.keyboard!.createCursorKeys();

        this.restartKey = this.input.keyboard!.addKey(
            Phaser.Input.Keyboard.KeyCodes.SPACE
        );

        // Stars
        this.stars = this.physics.add.group({
            key: "star",
            repeat: 11,
            setXY: { x: 12, y: 0, stepX: 70 },
        });

        this.stars.children.iterate((child) => {
            const star = child as Phaser.Physics.Arcade.Image;
            star.setBounceY(Phaser.Math.FloatBetween(0.4, 0.8));
            return true;
        });

        this.physics.add.collider(this.stars, this.platforms);

        this.physics.add.overlap(
            this.player,
            this.stars,
            this
                .handleCollectStar as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
            undefined,
            this
        );

        // Score UI
        this.scoreText = this.add.text(16, 16, "Score: 0", {
            fontSize: "32px",
            color: "#000",
        });

        // Bombs
        this.bombs = this.physics.add.group();

        this.physics.add.collider(this.bombs, this.platforms);
        this.physics.add.collider(
            this.player,
            this.bombs,
            this
                .handlePlayerBombCollision as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
            undefined,
            this
        );
    }

    private handlePlayerBombCollision(): void {
        if (this.gameOver) return;

        this.physics.pause();
        this.player.setTint(0xff0000);
        this.player.anims.play("turn");

        this.gameOver = true;

        this.gameOverText = this.add
            .text(400, 300, "GAME OVER\nPress SPACE to Restart", {
                fontSize: "48px",
                color: "#ff0000",
                align: "center",
            })
            .setOrigin(0.5);
    }

    private handleCollectStar(
        _playerObj: Phaser.GameObjects.GameObject,
        starObj: Phaser.GameObjects.GameObject
    ): void {
        const star = starObj as Phaser.Physics.Arcade.Image;
        star.disableBody(true, true);

        this.score += 10;
        this.scoreText.setText(`Score: ${this.score}`);

        // If all stars collected:
        if (this.stars.countActive(true) === 0) {
            // Re-enable all stars at top again
            this.stars.children.iterate((child) => {
                const s = child as Phaser.Physics.Arcade.Image;
                s.enableBody(true, s.x, 0, true, true);
                return true;
            });

            // Spawn a bomb on the opposite side of the player
            const bombX =
                this.player.x < 400
                    ? Phaser.Math.Between(400, 800)
                    : Phaser.Math.Between(0, 400);

            const bomb = this.bombs.create(
                bombX,
                16,
                "bomb"
            ) as Phaser.Physics.Arcade.Image;
            bomb.setBounce(1);
            bomb.setCollideWorldBounds(true);
            bomb.setVelocity(Phaser.Math.Between(-200, 200), 20);
            bomb.setGravity(0, 0);
        }
    }

    update() {
        if (this.gameOver) {
            if (Phaser.Input.Keyboard.JustDown(this.restartKey)) {
                this.scene.restart();
            }
            return;
        }

        if (this.cursors.left.isDown) {
            this.player.setVelocityX(-160);
            this.player.anims.play("left", true);
        } else if (this.cursors.right.isDown) {
            this.player.setVelocityX(160);
            this.player.anims.play("right", true);
        } else {
            this.player.setVelocityX(0);
            this.player.anims.play("turn", true);
        }

        const body = this.player.body as Phaser.Physics.Arcade.Body;

        // reset jumps when grounded
        if (body.blocked.down || body.touching.down) {
            this.jumps = 0;
        }

        // double jump (press-based)
        if (Phaser.Input.Keyboard.JustDown(this.cursors.up) && this.jumps < 2) {
            this.player.setVelocityY(-330);
            this.jumps++;
        }
    }
}
