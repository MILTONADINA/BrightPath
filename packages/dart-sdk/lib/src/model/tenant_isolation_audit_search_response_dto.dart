//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tenant_isolation_audit_fact_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tenant_isolation_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenant_isolation_audit_search_response_dto.g.dart';

/// TenantIsolationAuditSearchResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class TenantIsolationAuditSearchResponseDto
    implements
        Built<
          TenantIsolationAuditSearchResponseDto,
          TenantIsolationAuditSearchResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<TenantIsolationAuditFactDto> get data;

  @BuiltValueField(wireName: r'meta')
  TenantIsolationPageMetaDto get meta;

  TenantIsolationAuditSearchResponseDto._();

  factory TenantIsolationAuditSearchResponseDto([
    void updates(TenantIsolationAuditSearchResponseDtoBuilder b),
  ]) = _$TenantIsolationAuditSearchResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenantIsolationAuditSearchResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenantIsolationAuditSearchResponseDto> get serializer =>
      _$TenantIsolationAuditSearchResponseDtoSerializer();
}

class _$TenantIsolationAuditSearchResponseDtoSerializer
    implements PrimitiveSerializer<TenantIsolationAuditSearchResponseDto> {
  @override
  final Iterable<Type> types = const [
    TenantIsolationAuditSearchResponseDto,
    _$TenantIsolationAuditSearchResponseDto,
  ];

  @override
  final String wireName = r'TenantIsolationAuditSearchResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenantIsolationAuditSearchResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TenantIsolationAuditFactDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(TenantIsolationPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenantIsolationAuditSearchResponseDto object, {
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
    required TenantIsolationAuditSearchResponseDtoBuilder result,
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
                      FullType(TenantIsolationAuditFactDto),
                    ]),
                  )
                  as BuiltList<TenantIsolationAuditFactDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TenantIsolationPageMetaDto),
                  )
                  as TenantIsolationPageMetaDto;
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
  TenantIsolationAuditSearchResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenantIsolationAuditSearchResponseDtoBuilder();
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
