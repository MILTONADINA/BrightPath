//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_quiz_journey_quiz_summary_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_journey_quiz_page_dto.g.dart';

/// LmsQuizJourneyQuizPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class LmsQuizJourneyQuizPageDto
    implements
        Built<LmsQuizJourneyQuizPageDto, LmsQuizJourneyQuizPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<LmsQuizJourneyQuizSummaryDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  LmsQuizJourneyQuizPageDto._();

  factory LmsQuizJourneyQuizPageDto([
    void updates(LmsQuizJourneyQuizPageDtoBuilder b),
  ]) = _$LmsQuizJourneyQuizPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizJourneyQuizPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizJourneyQuizPageDto> get serializer =>
      _$LmsQuizJourneyQuizPageDtoSerializer();
}

class _$LmsQuizJourneyQuizPageDtoSerializer
    implements PrimitiveSerializer<LmsQuizJourneyQuizPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizJourneyQuizPageDto,
    _$LmsQuizJourneyQuizPageDto,
  ];

  @override
  final String wireName = r'LmsQuizJourneyQuizPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizJourneyQuizPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsQuizJourneyQuizSummaryDto),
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
    LmsQuizJourneyQuizPageDto object, {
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
    required LmsQuizJourneyQuizPageDtoBuilder result,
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
                      FullType(LmsQuizJourneyQuizSummaryDto),
                    ]),
                  )
                  as BuiltList<LmsQuizJourneyQuizSummaryDto>;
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
  LmsQuizJourneyQuizPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizJourneyQuizPageDtoBuilder();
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
