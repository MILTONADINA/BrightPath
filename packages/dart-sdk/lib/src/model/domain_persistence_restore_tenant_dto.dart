//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'domain_persistence_restore_tenant_dto.g.dart';

/// DomainPersistenceRestoreTenantDto
///
/// Properties:
/// * [reason]
/// * [intentId]
@BuiltValue()
abstract class DomainPersistenceRestoreTenantDto
    implements
        Built<
          DomainPersistenceRestoreTenantDto,
          DomainPersistenceRestoreTenantDtoBuilder
        > {
  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  DomainPersistenceRestoreTenantDto._();

  factory DomainPersistenceRestoreTenantDto([
    void updates(DomainPersistenceRestoreTenantDtoBuilder b),
  ]) = _$DomainPersistenceRestoreTenantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DomainPersistenceRestoreTenantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DomainPersistenceRestoreTenantDto> get serializer =>
      _$DomainPersistenceRestoreTenantDtoSerializer();
}

class _$DomainPersistenceRestoreTenantDtoSerializer
    implements PrimitiveSerializer<DomainPersistenceRestoreTenantDto> {
  @override
  final Iterable<Type> types = const [
    DomainPersistenceRestoreTenantDto,
    _$DomainPersistenceRestoreTenantDto,
  ];

  @override
  final String wireName = r'DomainPersistenceRestoreTenantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DomainPersistenceRestoreTenantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason';
    yield serializers.serialize(
      object.reason,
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
    DomainPersistenceRestoreTenantDto object, {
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
    required DomainPersistenceRestoreTenantDtoBuilder result,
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
  DomainPersistenceRestoreTenantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DomainPersistenceRestoreTenantDtoBuilder();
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
