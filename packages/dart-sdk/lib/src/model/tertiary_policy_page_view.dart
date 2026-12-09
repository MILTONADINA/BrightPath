//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_policy_version_item_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_policy_page_view.g.dart';

/// TertiaryPolicyPageView
///
/// Properties:
/// * [data]
/// * [nextCursor] - Pass as `after` for the next page; null on the last page
@BuiltValue()
abstract class TertiaryPolicyPageView
    implements Built<TertiaryPolicyPageView, TertiaryPolicyPageViewBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<TertiaryPolicyVersionItemView> get data;

  /// Pass as `after` for the next page; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  TertiaryPolicyPageView._();

  factory TertiaryPolicyPageView([
    void updates(TertiaryPolicyPageViewBuilder b),
  ]) = _$TertiaryPolicyPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryPolicyPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryPolicyPageView> get serializer =>
      _$TertiaryPolicyPageViewSerializer();
}

class _$TertiaryPolicyPageViewSerializer
    implements PrimitiveSerializer<TertiaryPolicyPageView> {
  @override
  final Iterable<Type> types = const [
    TertiaryPolicyPageView,
    _$TertiaryPolicyPageView,
  ];

  @override
  final String wireName = r'TertiaryPolicyPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryPolicyPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryPolicyVersionItemView),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryPolicyPageView object, {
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
    required TertiaryPolicyPageViewBuilder result,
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
                      FullType(TertiaryPolicyVersionItemView),
                    ]),
                  )
                  as BuiltList<TertiaryPolicyVersionItemView>;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryPolicyPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryPolicyPageViewBuilder();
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
