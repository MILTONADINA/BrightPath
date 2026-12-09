//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tvet_placement_assessment_outcome_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_assessment_record_response_dto.g.dart';

/// TvetPlacementAssessmentRecordResponseDto
///
/// Properties:
/// * [schemaVersion]
/// * [outcomes]
@BuiltValue()
abstract class TvetPlacementAssessmentRecordResponseDto
    implements
        Built<
          TvetPlacementAssessmentRecordResponseDto,
          TvetPlacementAssessmentRecordResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'schema_version')
  num get schemaVersion;

  @BuiltValueField(wireName: r'outcomes')
  BuiltList<TvetPlacementAssessmentOutcomeRowDto> get outcomes;

  TvetPlacementAssessmentRecordResponseDto._();

  factory TvetPlacementAssessmentRecordResponseDto([
    void updates(TvetPlacementAssessmentRecordResponseDtoBuilder b),
  ]) = _$TvetPlacementAssessmentRecordResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementAssessmentRecordResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementAssessmentRecordResponseDto> get serializer =>
      _$TvetPlacementAssessmentRecordResponseDtoSerializer();
}

class _$TvetPlacementAssessmentRecordResponseDtoSerializer
    implements PrimitiveSerializer<TvetPlacementAssessmentRecordResponseDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementAssessmentRecordResponseDto,
    _$TvetPlacementAssessmentRecordResponseDto,
  ];

  @override
  final String wireName = r'TvetPlacementAssessmentRecordResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementAssessmentRecordResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'schema_version';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(num),
    );
    yield r'outcomes';
    yield serializers.serialize(
      object.outcomes,
      specifiedType: const FullType(BuiltList, [
        FullType(TvetPlacementAssessmentOutcomeRowDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetPlacementAssessmentRecordResponseDto object, {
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
    required TvetPlacementAssessmentRecordResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'schema_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.schemaVersion = valueDes;
          break;
        case r'outcomes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TvetPlacementAssessmentOutcomeRowDto),
                    ]),
                  )
                  as BuiltList<TvetPlacementAssessmentOutcomeRowDto>;
          result.outcomes.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetPlacementAssessmentRecordResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementAssessmentRecordResponseDtoBuilder();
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
