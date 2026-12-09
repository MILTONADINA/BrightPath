//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_revocation_dto.g.dart';

/// InstitutionModelRevocationDto
///
/// Properties:
/// * [organizationId] - Leaf school organization (ADR-006); never the group root.
/// * [intentId] - Client intent id; send the same value as Idempotency-Key.
/// * [reason]
@BuiltValue()
abstract class InstitutionModelRevocationDto
    implements
        Built<
          InstitutionModelRevocationDto,
          InstitutionModelRevocationDtoBuilder
        > {
  /// Leaf school organization (ADR-006); never the group root.
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id; send the same value as Idempotency-Key.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  InstitutionModelRevocationDto._();

  factory InstitutionModelRevocationDto([
    void updates(InstitutionModelRevocationDtoBuilder b),
  ]) = _$InstitutionModelRevocationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelRevocationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelRevocationDto> get serializer =>
      _$InstitutionModelRevocationDtoSerializer();
}

class _$InstitutionModelRevocationDtoSerializer
    implements PrimitiveSerializer<InstitutionModelRevocationDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelRevocationDto,
    _$InstitutionModelRevocationDto,
  ];

  @override
  final String wireName = r'InstitutionModelRevocationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelRevocationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelRevocationDto object, {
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
    required InstitutionModelRevocationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelRevocationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelRevocationDtoBuilder();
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
