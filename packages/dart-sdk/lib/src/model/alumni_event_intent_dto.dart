//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_intent_dto.g.dart';

/// AlumniEventIntentDto
///
/// Properties:
/// * [intentId] - Stable operation identity
@BuiltValue()
abstract class AlumniEventIntentDto
    implements Built<AlumniEventIntentDto, AlumniEventIntentDtoBuilder> {
  /// Stable operation identity
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AlumniEventIntentDto._();

  factory AlumniEventIntentDto([void updates(AlumniEventIntentDtoBuilder b)]) =
      _$AlumniEventIntentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventIntentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventIntentDto> get serializer =>
      _$AlumniEventIntentDtoSerializer();
}

class _$AlumniEventIntentDtoSerializer
    implements PrimitiveSerializer<AlumniEventIntentDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventIntentDto,
    _$AlumniEventIntentDto,
  ];

  @override
  final String wireName = r'AlumniEventIntentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventIntentDto object, {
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
    AlumniEventIntentDto object, {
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
    required AlumniEventIntentDtoBuilder result,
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
  AlumniEventIntentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventIntentDtoBuilder();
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
