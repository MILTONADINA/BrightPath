//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_journey_start_dto.g.dart';

/// LmsQuizJourneyStartDto
///
/// Properties:
/// * [organizationId]
/// * [intentId]
/// * [version] - The exact published version the learner opened
@BuiltValue()
abstract class LmsQuizJourneyStartDto
    implements Built<LmsQuizJourneyStartDto, LmsQuizJourneyStartDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The exact published version the learner opened
  @BuiltValueField(wireName: r'version')
  num get version;

  LmsQuizJourneyStartDto._();

  factory LmsQuizJourneyStartDto([
    void updates(LmsQuizJourneyStartDtoBuilder b),
  ]) = _$LmsQuizJourneyStartDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizJourneyStartDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizJourneyStartDto> get serializer =>
      _$LmsQuizJourneyStartDtoSerializer();
}

class _$LmsQuizJourneyStartDtoSerializer
    implements PrimitiveSerializer<LmsQuizJourneyStartDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizJourneyStartDto,
    _$LmsQuizJourneyStartDto,
  ];

  @override
  final String wireName = r'LmsQuizJourneyStartDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizJourneyStartDto object, {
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
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizJourneyStartDto object, {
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
    required LmsQuizJourneyStartDtoBuilder result,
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizJourneyStartDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizJourneyStartDtoBuilder();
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
