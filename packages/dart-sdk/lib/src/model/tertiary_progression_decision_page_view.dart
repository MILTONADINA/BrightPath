//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_progression_decision_item_view.dart';
import 'package:brightpath_api/src/model/tertiary_progression_actions_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_progression_decision_page_view.g.dart';

/// TertiaryProgressionDecisionPageView
///
/// Properties:
/// * [data]
/// * [nextCursor] - Pass as `after` for the next page. A page may be shorter than `limit` while this is set.
/// * [actions]
@BuiltValue()
abstract class TertiaryProgressionDecisionPageView
    implements
        Built<
          TertiaryProgressionDecisionPageView,
          TertiaryProgressionDecisionPageViewBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<TertiaryProgressionDecisionItemView> get data;

  /// Pass as `after` for the next page. A page may be shorter than `limit` while this is set.
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'actions')
  TertiaryProgressionActionsView get actions;

  TertiaryProgressionDecisionPageView._();

  factory TertiaryProgressionDecisionPageView([
    void updates(TertiaryProgressionDecisionPageViewBuilder b),
  ]) = _$TertiaryProgressionDecisionPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryProgressionDecisionPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryProgressionDecisionPageView> get serializer =>
      _$TertiaryProgressionDecisionPageViewSerializer();
}

class _$TertiaryProgressionDecisionPageViewSerializer
    implements PrimitiveSerializer<TertiaryProgressionDecisionPageView> {
  @override
  final Iterable<Type> types = const [
    TertiaryProgressionDecisionPageView,
    _$TertiaryProgressionDecisionPageView,
  ];

  @override
  final String wireName = r'TertiaryProgressionDecisionPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryProgressionDecisionPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryProgressionDecisionItemView),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'actions';
    yield serializers.serialize(
      object.actions,
      specifiedType: const FullType(TertiaryProgressionActionsView),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryProgressionDecisionPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required TertiaryProgressionDecisionPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryProgressionDecisionItemView),
                    ]),
                  )
                  as BuiltList<TertiaryProgressionDecisionItemView>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'actions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryProgressionActionsView,
                    ),
                  )
                  as TertiaryProgressionActionsView;
          result.actions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryProgressionDecisionPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryProgressionDecisionPageViewBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
