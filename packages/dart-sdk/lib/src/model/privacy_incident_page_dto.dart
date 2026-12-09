//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/privacy_incident_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/privacy_incident_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_incident_page_dto.g.dart';

/// PrivacyIncidentPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class PrivacyIncidentPageDto
    implements Built<PrivacyIncidentPageDto, PrivacyIncidentPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<PrivacyIncidentViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  PrivacyIncidentPageMetaDto get meta;

  PrivacyIncidentPageDto._();

  factory PrivacyIncidentPageDto([
    void updates(PrivacyIncidentPageDtoBuilder b),
  ]) = _$PrivacyIncidentPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyIncidentPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyIncidentPageDto> get serializer =>
      _$PrivacyIncidentPageDtoSerializer();
}

class _$PrivacyIncidentPageDtoSerializer
    implements PrimitiveSerializer<PrivacyIncidentPageDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyIncidentPageDto,
    _$PrivacyIncidentPageDto,
  ];

  @override
  final String wireName = r'PrivacyIncidentPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyIncidentPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(PrivacyIncidentViewDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(PrivacyIncidentPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyIncidentPageDto object, {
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
    required PrivacyIncidentPageDtoBuilder result,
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
                      FullType(PrivacyIncidentViewDto),
                    ]),
                  )
                  as BuiltList<PrivacyIncidentViewDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(PrivacyIncidentPageMetaDto),
                  )
                  as PrivacyIncidentPageMetaDto;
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
  PrivacyIncidentPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyIncidentPageDtoBuilder();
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
