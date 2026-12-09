//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'revoke_purpose_grant_dto.g.dart';

/// RevokePurposeGrantDto
///
/// Properties:
/// * [intentId] - Idempotency key
@BuiltValue()
abstract class RevokePurposeGrantDto
    implements Built<RevokePurposeGrantDto, RevokePurposeGrantDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RevokePurposeGrantDto._();

  factory RevokePurposeGrantDto([
    void updates(RevokePurposeGrantDtoBuilder b),
  ]) = _$RevokePurposeGrantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RevokePurposeGrantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RevokePurposeGrantDto> get serializer =>
      _$RevokePurposeGrantDtoSerializer();
}

class _$RevokePurposeGrantDtoSerializer
    implements PrimitiveSerializer<RevokePurposeGrantDto> {
  @override
  final Iterable<Type> types = const [
    RevokePurposeGrantDto,
    _$RevokePurposeGrantDto,
  ];

  @override
  final String wireName = r'RevokePurposeGrantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RevokePurposeGrantDto object, {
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
    RevokePurposeGrantDto object, {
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
    required RevokePurposeGrantDtoBuilder result,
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
  RevokePurposeGrantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RevokePurposeGrantDtoBuilder();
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
