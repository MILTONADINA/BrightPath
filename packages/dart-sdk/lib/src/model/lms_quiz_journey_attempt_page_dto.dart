//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_quiz_journey_attempt_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_journey_attempt_page_dto.g.dart';

/// LmsQuizJourneyAttemptPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class LmsQuizJourneyAttemptPageDto
    implements
        Built<
          LmsQuizJourneyAttemptPageDto,
          LmsQuizJourneyAttemptPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<LmsQuizJourneyAttemptDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  LmsQuizJourneyAttemptPageDto._();

  factory LmsQuizJourneyAttemptPageDto([
    void updates(LmsQuizJourneyAttemptPageDtoBuilder b),
  ]) = _$LmsQuizJourneyAttemptPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizJourneyAttemptPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizJourneyAttemptPageDto> get serializer =>
      _$LmsQuizJourneyAttemptPageDtoSerializer();
}

class _$LmsQuizJourneyAttemptPageDtoSerializer
    implements PrimitiveSerializer<LmsQuizJourneyAttemptPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizJourneyAttemptPageDto,
    _$LmsQuizJourneyAttemptPageDto,
  ];

  @override
  final String wireName = r'LmsQuizJourneyAttemptPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizJourneyAttemptPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsQuizJourneyAttemptDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizJourneyAttemptPageDto object, {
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
    required LmsQuizJourneyAttemptPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsQuizJourneyAttemptDto),
                    ]),
                  )
                  as BuiltList<LmsQuizJourneyAttemptDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizJourneyAttemptPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizJourneyAttemptPageDtoBuilder();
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
