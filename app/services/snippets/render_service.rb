module Snippets
  class RenderService
    class RenderingError < StandardError; end

    VIEWPORT_META = '<meta name="viewport" content="width=device-width, initial-scale=1" />'.freeze

    SAFE_TAGS = %w[
      a abbr b blockquote br button caption code div em figcaption figure footer
      h1 h2 h3 h4 h5 h6 header hr img li main nav ol p pre section small span strong
      table tbody td tfoot th thead tr ul
    ].freeze
    SAFE_ATTRIBUTES = %w[
      alt aria-hidden aria-label aria-live class data-id data-key data-name href id
      rel role src style target title viewBox fill d loading
    ].freeze

    def initialize(snippet:, assigns: {})
      @snippet = snippet
      @assigns = assigns.stringify_keys
      @sanitizer = Rails::Html::SafeListSanitizer.new
    end

    def call
      <<~HTML
        <!doctype html>
        <html lang="en">
          <head>
            <meta charset="utf-8" />
            #{VIEWPORT_META}
            <style>
#{compiled_css}
            </style>
          </head>
          <body class="min-h-screen">#{sanitized_body}</body>
        </html>
      HTML
    rescue Liquid::Error => e
      raise RenderingError, e.message
    end

    private

    attr_reader :snippet, :assigns, :sanitizer

    def sanitized_body
      sanitizer.sanitize(rendered_body, tags: SAFE_TAGS, attributes: SAFE_ATTRIBUTES)
    end

    def compiled_css
      @compiled_css ||= begin
        Snippets::TailwindCompiler.new(html: rendered_body, css: snippet.css_content).call
      rescue Snippets::TailwindCompiler::CompilationError => e
        Rails.logger.warn("Tailwind compilation failed: #{e.message}") if defined?(Rails.logger)
        safe_css
      end
    end

    def rendered_body
      @rendered_body ||= liquid_template.render(assigns, strict_variables: false, strict_filters: false)
    end

    def liquid_template
      @liquid_template ||= Liquid::Template.parse(snippet.html_content.to_s, error_mode: :strict)
    end

    def safe_css
      snippet.css_content.to_s.gsub(/<\/?script[^>]*>/i, "").gsub(/<\/?style[^>]*>/i, "")
    end
  end
end
