//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_keys_approve_dto.g.dart';

/// SecurityKeysApproveDto
///
/// Properties:
/// * [intentId] - Durable intent id (idempotency contract)
@BuiltValue()
abstract class SecurityKeysApproveDto
    implements Built<SecurityKeysApproveDto, SecurityKeysApproveDtoBuilder> {
  /// Durable intent id (idempotency contract)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  SecurityKeysApproveDto._();

  factory SecurityKeysApproveDto([
    void updates(SecurityKeysApproveDtoBuilder b),
  ]) = _$SecurityKeysApproveDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityKeysApproveDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityKeysApproveDto> get serializer =>
      _$SecurityKeysApproveDtoSerializer();
}

class _$SecurityKeysApproveDtoSerializer
    implements PrimitiveSerializer<SecurityKeysApproveDto> {
  @override
  final Iterable<Type> types = const [
    SecurityKeysApproveDto,
    _$SecurityKeysApproveDto,
  ];

  @override
  final String wireName = r'SecurityKeysApproveDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityKeysApproveDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityKeysApproveDto object, {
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
    required SecurityKeysApproveDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  SecurityKeysApproveDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityKeysApproveDtoBuilder();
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
