//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'domain_persistence_archive_tenant_dto.g.dart';

/// DomainPersistenceArchiveTenantDto
///
/// Properties:
/// * [reason]
/// * [effectiveAt] - ISO 8601 instant with an explicit offset
/// * [intentId]
@BuiltValue()
abstract class DomainPersistenceArchiveTenantDto
    implements
        Built<
          DomainPersistenceArchiveTenantDto,
          DomainPersistenceArchiveTenantDtoBuilder
        > {
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// ISO 8601 instant with an explicit offset
  @BuiltValueField(wireName: r'effective_at')
  String get effectiveAt;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  DomainPersistenceArchiveTenantDto._();

  factory DomainPersistenceArchiveTenantDto([
    void updates(DomainPersistenceArchiveTenantDtoBuilder b),
  ]) = _$DomainPersistenceArchiveTenantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DomainPersistenceArchiveTenantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DomainPersistenceArchiveTenantDto> get serializer =>
      _$DomainPersistenceArchiveTenantDtoSerializer();
}

class _$DomainPersistenceArchiveTenantDtoSerializer
    implements PrimitiveSerializer<DomainPersistenceArchiveTenantDto> {
  @override
  final Iterable<Type> types = const [
    DomainPersistenceArchiveTenantDto,
    _$DomainPersistenceArchiveTenantDto,
  ];

  @override
  final String wireName = r'DomainPersistenceArchiveTenantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DomainPersistenceArchiveTenantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DomainPersistenceArchiveTenantDto object, {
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
    required DomainPersistenceArchiveTenantDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveAt = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DomainPersistenceArchiveTenantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DomainPersistenceArchiveTenantDtoBuilder();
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
