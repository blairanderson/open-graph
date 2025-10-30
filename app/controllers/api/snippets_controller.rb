module Api
  class SnippetsController < ApplicationController
    protect_from_forgery with: :null_session

    before_action :set_snippet, only: %i[show update destroy]

    rescue_from ActiveRecord::RecordNotFound do
      render json: { error: "Snippet not found" }, status: :not_found
    end

    def index
      snippets = Snippet.recent_first.limit(50)
      render json: serialize(snippets)
    end

    def show
      render json: serialize(@snippet)
    end

    def create
      snippet = Snippet.new(default_snippet_attributes.merge(snippet_params))

      if snippet.save
        session[:snippet_id] = snippet.id
        render json: serialize(snippet), status: :created
      else
        render json: { errors: snippet.errors.full_messages }, status: :unprocessable_entity
      end
    end

    def update
      if @snippet.update(snippet_params)
        render json: serialize(@snippet)
      else
        render json: { errors: @snippet.errors.full_messages }, status: :unprocessable_entity
      end
    end

    def destroy
      @snippet.destroy
      head :no_content
    end

    private

    def serialize(resource)
      case resource
      when ActiveRecord::Relation
        resource.map { |snippet| serialize(snippet) }
      else
        resource.as_json(only: %i[id uuid title slug html_content css_content created_at updated_at])
      end
    end

    def set_snippet
      @snippet = Snippet.find_by_identifier!(params[:id])
    end

    def snippet_params
      params.fetch(:snippet, {}).permit(:title, :slug, :html_content, :css_content)
    end

    def default_snippet_attributes
      {
        title: "Untitled snippet",
        html_content: DEFAULT_HTML_TEMPLATE,
        css_content: DEFAULT_CSS_TEMPLATE
      }
    end

    DEFAULT_HTML_TEMPLATE = <<~HTML.freeze
      <div class="p-8 text-center bg-white shadow rounded">
        <h1 class="text-3xl font-bold text-gray-900">{{ title | default: "Hello" }}</h1>
        <p class="mt-2 text-gray-600">{{ description | default: "Add your copy here." }}</p>
      </div>
    HTML

    DEFAULT_CSS_TEMPLATE = <<~CSS.freeze
      body {
        background-color: #f8fafc;
      }
    CSS
  end
end
