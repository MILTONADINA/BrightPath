//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_assignment_journey_lateness_fact_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_lateness_fact_page_dto.g.dart';

/// LmsAssignmentJourneyLatenessFactPageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class LmsAssignmentJourneyLatenessFactPageDto
    implements
        Built<
          LmsAssignmentJourneyLatenessFactPageDto,
          LmsAssignmentJourneyLatenessFactPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<LmsAssignmentJourneyLatenessFactDto> get data;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  LmsAssignmentJourneyLatenessFactPageDto._();

  factory LmsAssignmentJourneyLatenessFactPageDto([
    void updates(LmsAssignmentJourneyLatenessFactPageDtoBuilder b),
  ]) = _$LmsAssignmentJourneyLatenessFactPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyLatenessFactPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyLatenessFactPageDto> get serializer =>
      _$LmsAssignmentJourneyLatenessFactPageDtoSerializer();
}

class _$LmsAssignmentJourneyLatenessFactPageDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyLatenessFactPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyLatenessFactPageDto,
    _$LmsAssignmentJourneyLatenessFactPageDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyLatenessFactPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyLatenessFactPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsAssignmentJourneyLatenessFactDto),
      ]),
    );
    yield r'nextCursor';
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
    LmsAssignmentJourneyLatenessFactPageDto object, {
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
    required LmsAssignmentJourneyLatenessFactPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsAssignmentJourneyLatenessFactDto),
                    ]),
                  )
                  as BuiltList<LmsAssignmentJourneyLatenessFactDto>;
          result.data.replace(valueDes);
          break;
        case r'nextCursor':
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
  LmsAssignmentJourneyLatenessFactPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyLatenessFactPageDtoBuilder();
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
