require "test_helper"

class Api::SnippetsControllerTest < ActionDispatch::IntegrationTest
  setup do
    @snippet = snippets(:one)
  end

  test "should list snippets" do
    get api_snippets_url, as: :json
    assert_response :success

    body = JSON.parse(response.body)
    assert body.is_a?(Array), "expected array response"
    assert_equal @snippet.slug, body.first.fetch("slug")
  end

  test "should show snippet" do
    get api_snippet_url(@snippet), as: :json
    assert_response :success

    body = JSON.parse(response.body)
    assert_equal @snippet.slug, body.fetch("slug")
    assert body.key?("html_content")
  end

  test "should create snippet" do
    assert_difference("Snippet.count") do
      post api_snippets_url,
           params: { snippet: { title: "Test", html_content: "<p>{{ title }}</p>", css_content: "p { color: red; }" } },
           as: :json
    end

    assert_response :created
    body = JSON.parse(response.body)
    assert_equal "Test", body.fetch("title")
    assert body.fetch("slug").present?
  end

  test "should update snippet" do
    patch api_snippet_url(@snippet),
          params: { snippet: { title: "Updated" } },
          as: :json

    assert_response :success
    body = JSON.parse(response.body)
    assert_equal "Updated", body.fetch("title")
  end

  test "should destroy snippet" do
    assert_difference("Snippet.count", -1) do
      delete api_snippet_url(@snippet), as: :json
    end

    assert_response :no_content
  end
end

