//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/privacy_rights_case_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/privacy_id_cursor_page_meta_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_rights_case_page_view.g.dart';

/// PrivacyRightsCasePageView
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class PrivacyRightsCasePageView
    implements
        Built<PrivacyRightsCasePageView, PrivacyRightsCasePageViewBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<PrivacyRightsCaseViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  PrivacyIdCursorPageMetaView get meta;

  PrivacyRightsCasePageView._();

  factory PrivacyRightsCasePageView([
    void updates(PrivacyRightsCasePageViewBuilder b),
  ]) = _$PrivacyRightsCasePageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyRightsCasePageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyRightsCasePageView> get serializer =>
      _$PrivacyRightsCasePageViewSerializer();
}

class _$PrivacyRightsCasePageViewSerializer
    implements PrimitiveSerializer<PrivacyRightsCasePageView> {
  @override
  final Iterable<Type> types = const [
    PrivacyRightsCasePageView,
    _$PrivacyRightsCasePageView,
  ];

  @override
  final String wireName = r'PrivacyRightsCasePageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyRightsCasePageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(PrivacyRightsCaseViewDto),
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
    PrivacyRightsCasePageView object, {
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
    required PrivacyRightsCasePageViewBuilder result,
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
                      FullType(PrivacyRightsCaseViewDto),
                    ]),
                  )
                  as BuiltList<PrivacyRightsCaseViewDto>;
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
  PrivacyRightsCasePageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyRightsCasePageViewBuilder();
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
