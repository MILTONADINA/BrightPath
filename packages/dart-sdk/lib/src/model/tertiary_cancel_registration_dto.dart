//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_cancel_registration_dto.g.dart';

/// TertiaryCancelRegistrationDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
@BuiltValue()
abstract class TertiaryCancelRegistrationDto
    implements
        Built<
          TertiaryCancelRegistrationDto,
          TertiaryCancelRegistrationDtoBuilder
        > {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TertiaryCancelRegistrationDto._();

  factory TertiaryCancelRegistrationDto([
    void updates(TertiaryCancelRegistrationDtoBuilder b),
  ]) = _$TertiaryCancelRegistrationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryCancelRegistrationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryCancelRegistrationDto> get serializer =>
      _$TertiaryCancelRegistrationDtoSerializer();
}

class _$TertiaryCancelRegistrationDtoSerializer
    implements PrimitiveSerializer<TertiaryCancelRegistrationDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryCancelRegistrationDto,
    _$TertiaryCancelRegistrationDto,
  ];

  @override
  final String wireName = r'TertiaryCancelRegistrationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryCancelRegistrationDto object, {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryCancelRegistrationDto object, {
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
    required TertiaryCancelRegistrationDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryCancelRegistrationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryCancelRegistrationDtoBuilder();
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
