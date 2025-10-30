class PlaygroundController < ApplicationController
  def show
    @snippet_id = session[:snippet_id] || params[:snippet_id]
  end
end
