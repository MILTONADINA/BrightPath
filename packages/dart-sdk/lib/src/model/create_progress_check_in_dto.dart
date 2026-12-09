//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_progress_check_in_dto.g.dart';

/// CreateProgressCheckInDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [summary] - Minimal progress summary (no participant data)
@BuiltValue()
abstract class CreateProgressCheckInDto
    implements
        Built<CreateProgressCheckInDto, CreateProgressCheckInDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Minimal progress summary (no participant data)
  @BuiltValueField(wireName: r'summary')
  String get summary;

  CreateProgressCheckInDto._();

  factory CreateProgressCheckInDto([
    void updates(CreateProgressCheckInDtoBuilder b),
  ]) = _$CreateProgressCheckInDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateProgressCheckInDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateProgressCheckInDto> get serializer =>
      _$CreateProgressCheckInDtoSerializer();
}

class _$CreateProgressCheckInDtoSerializer
    implements PrimitiveSerializer<CreateProgressCheckInDto> {
  @override
  final Iterable<Type> types = const [
    CreateProgressCheckInDto,
    _$CreateProgressCheckInDto,
  ];

  @override
  final String wireName = r'CreateProgressCheckInDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateProgressCheckInDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'summary';
    yield serializers.serialize(
      object.summary,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateProgressCheckInDto object, {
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
    required CreateProgressCheckInDtoBuilder result,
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
        case r'summary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.summary = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateProgressCheckInDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateProgressCheckInDtoBuilder();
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
