//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_assignment_journey_result_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_result_history_dto.g.dart';

/// LmsAssignmentJourneyResultHistoryDto
///
/// Properties:
/// * [data]
/// * [nextCursor] - Always null: the lineage is one bounded page
@BuiltValue()
abstract class LmsAssignmentJourneyResultHistoryDto
    implements
        Built<
          LmsAssignmentJourneyResultHistoryDto,
          LmsAssignmentJourneyResultHistoryDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<LmsAssignmentJourneyResultViewDto> get data;

  /// Always null: the lineage is one bounded page
  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  LmsAssignmentJourneyResultHistoryDto._();

  factory LmsAssignmentJourneyResultHistoryDto([
    void updates(LmsAssignmentJourneyResultHistoryDtoBuilder b),
  ]) = _$LmsAssignmentJourneyResultHistoryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyResultHistoryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyResultHistoryDto> get serializer =>
      _$LmsAssignmentJourneyResultHistoryDtoSerializer();
}

class _$LmsAssignmentJourneyResultHistoryDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyResultHistoryDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyResultHistoryDto,
    _$LmsAssignmentJourneyResultHistoryDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyResultHistoryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyResultHistoryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsAssignmentJourneyResultViewDto),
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
    LmsAssignmentJourneyResultHistoryDto object, {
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
    required LmsAssignmentJourneyResultHistoryDtoBuilder result,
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
                      FullType(LmsAssignmentJourneyResultViewDto),
                    ]),
                  )
                  as BuiltList<LmsAssignmentJourneyResultViewDto>;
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
  LmsAssignmentJourneyResultHistoryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyResultHistoryDtoBuilder();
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
