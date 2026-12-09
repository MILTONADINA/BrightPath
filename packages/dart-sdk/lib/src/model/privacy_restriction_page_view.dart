//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/privacy_restriction_view.dart';
import 'package:brightpath_api/src/model/privacy_id_cursor_page_meta_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_restriction_page_view.g.dart';

/// PrivacyRestrictionPageView
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class PrivacyRestrictionPageView
    implements
        Built<PrivacyRestrictionPageView, PrivacyRestrictionPageViewBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<PrivacyRestrictionView> get data;

  @BuiltValueField(wireName: r'meta')
  PrivacyIdCursorPageMetaView get meta;

  PrivacyRestrictionPageView._();

  factory PrivacyRestrictionPageView([
    void updates(PrivacyRestrictionPageViewBuilder b),
  ]) = _$PrivacyRestrictionPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyRestrictionPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyRestrictionPageView> get serializer =>
      _$PrivacyRestrictionPageViewSerializer();
}

class _$PrivacyRestrictionPageViewSerializer
    implements PrimitiveSerializer<PrivacyRestrictionPageView> {
  @override
  final Iterable<Type> types = const [
    PrivacyRestrictionPageView,
    _$PrivacyRestrictionPageView,
  ];

  @override
  final String wireName = r'PrivacyRestrictionPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyRestrictionPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(PrivacyRestrictionView),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(PrivacyIdCursorPageMetaView),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyRestrictionPageView object, {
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
    required PrivacyRestrictionPageViewBuilder result,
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
                      FullType(PrivacyRestrictionView),
                    ]),
                  )
                  as BuiltList<PrivacyRestrictionView>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(PrivacyIdCursorPageMetaView),
                  )
                  as PrivacyIdCursorPageMetaView;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyRestrictionPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyRestrictionPageViewBuilder();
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
