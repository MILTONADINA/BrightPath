-- =====================================================
-- Migration #42: Advanced Discussion Forums
-- =====================================================
-- Description: Threaded forum structure for better discussion management
-- Tables: forum_topics, forum_replies
-- Version: 1.0
-- Date: 2025-01-17
-- =====================================================

-- Forum Topics table
CREATE TABLE forum_topics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    forum_id UUID NOT NULL REFERENCES discussion_forums(id) ON DELETE CASCADE,
    created_by UUID NOT NULL REFERENCES users(id),
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    is_pinned BOOLEAN DEFAULT FALSE,
    is_locked BOOLEAN DEFAULT FALSE,
    views_count INTEGER DEFAULT 0 CHECK (views_count >= 0),
    replies_count INTEGER DEFAULT 0 CHECK (replies_count >= 0),
    last_activity_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_activity_by UUID REFERENCES users(id) ON DELETE SET NULL,
    is_resolved BOOLEAN DEFAULT FALSE,
    tags VARCHAR(100)[],
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_forum_topics_forum ON forum_topics(forum_id);
CREATE INDEX idx_forum_topics_created_by ON forum_topics(created_by);
CREATE INDEX idx_forum_topics_pinned ON forum_topics(forum_id, is_pinned) WHERE is_pinned = TRUE;
CREATE INDEX idx_forum_topics_activity ON forum_topics(forum_id, last_activity_at DESC);
CREATE INDEX idx_forum_topics_tags ON forum_topics USING GIN(tags);

COMMENT ON TABLE forum_topics IS 'Discussion threads within forums';

-- Forum Replies table
CREATE TABLE forum_replies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    topic_id UUID NOT NULL REFERENCES forum_topics(id) ON DELETE CASCADE,
    parent_reply_id UUID REFERENCES forum_replies(id) ON DELETE CASCADE,
    created_by UUID NOT NULL REFERENCES users(id),
    content TEXT NOT NULL,
    is_best_answer BOOLEAN DEFAULT FALSE,
    is_edited BOOLEAN DEFAULT FALSE,
    edited_at TIMESTAMP WITH TIME ZONE,
    likes_count INTEGER DEFAULT 0 CHECK (likes_count >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_forum_replies_topic ON forum_replies(topic_id);
CREATE INDEX idx_forum_replies_parent ON forum_replies(parent_reply_id);
CREATE INDEX idx_forum_replies_created_by ON forum_replies(created_by);
CREATE INDEX idx_forum_replies_best_answer ON forum_replies(topic_id) WHERE is_best_answer = TRUE;
CREATE INDEX idx_forum_replies_created_at ON forum_replies(topic_id, created_at);

COMMENT ON TABLE forum_replies IS 'Responses to forum topics (supports threading)';

-- Auto-update triggers
CREATE TRIGGER update_forum_topics_updated_at BEFORE UPDATE ON forum_topics
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_forum_replies_updated_at BEFORE UPDATE ON forum_replies
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Trigger to update topic reply count and last activity
CREATE OR REPLACE FUNCTION update_forum_topic_stats()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE forum_topics 
        SET 
            replies_count = replies_count + 1,
            last_activity_at = NEW.created_at,
            last_activity_by = NEW.created_by
        WHERE id = NEW.topic_id;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE forum_topics 
        SET replies_count = GREATEST(0, replies_count - 1)
        WHERE id = OLD.topic_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER forum_reply_stats_trigger
    AFTER INSERT OR DELETE ON forum_replies
    FOR EACH ROW EXECUTE FUNCTION update_forum_topic_stats();


