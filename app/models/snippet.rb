require "securerandom"

class Snippet < ApplicationRecord
  before_validation :assign_uuid
  before_validation :prepare_slug

  validates :uuid, presence: true, uniqueness: true
  validates :slug, presence: true, uniqueness: true
  validates :title, presence: true
  validates :html_content, presence: true

  scope :recent_first, -> { order(updated_at: :desc) }

  def self.find_by_identifier!(identifier)
    find_by(slug: identifier) || find_by(uuid: identifier) || find(identifier)
  end

  private

  def assign_uuid
    self.uuid ||= SecureRandom.uuid
  end

  def prepare_slug
    base = slug.presence || title
    normalized = base.to_s.parameterize
    normalized = SecureRandom.alphanumeric(8).downcase if normalized.blank?

    self.slug = next_available_slug(normalized)
  end

  def next_available_slug(base)
    candidate = base
    counter = 2

    while self.class.where.not(id: id).exists?(slug: candidate)
      candidate = "#{base}-#{counter}"
      counter += 1
    end

    candidate
  end
end
