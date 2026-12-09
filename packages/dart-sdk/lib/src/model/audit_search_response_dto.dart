//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/audit_search_item_dto.dart';
import 'package:brightpath_api/src/model/audit_search_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'audit_search_response_dto.g.dart';

/// AuditSearchResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class AuditSearchResponseDto
    implements Built<AuditSearchResponseDto, AuditSearchResponseDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<AuditSearchItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  AuditSearchMetaDto get meta;

  AuditSearchResponseDto._();

  factory AuditSearchResponseDto([
    void updates(AuditSearchResponseDtoBuilder b),
  ]) = _$AuditSearchResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuditSearchResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuditSearchResponseDto> get serializer =>
      _$AuditSearchResponseDtoSerializer();
}

class _$AuditSearchResponseDtoSerializer
    implements PrimitiveSerializer<AuditSearchResponseDto> {
  @override
  final Iterable<Type> types = const [
    AuditSearchResponseDto,
    _$AuditSearchResponseDto,
  ];

  @override
  final String wireName = r'AuditSearchResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuditSearchResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(AuditSearchItemDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AuditSearchMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AuditSearchResponseDto object, {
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
    required AuditSearchResponseDtoBuilder result,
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
                      FullType(AuditSearchItemDto),
                    ]),
                  )
                  as BuiltList<AuditSearchItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AuditSearchMetaDto),
                  )
                  as AuditSearchMetaDto;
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
  AuditSearchResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuditSearchResponseDtoBuilder();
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
