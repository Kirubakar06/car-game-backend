ALTER TABLE "user_profiles"
ADD COLUMN "coins" INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX "user_rewards_user_id_reward_id_key"
ON "user_rewards"("user_id", "reward_id");
