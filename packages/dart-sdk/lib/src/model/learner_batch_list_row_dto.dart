//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/learner_batch_list_counts_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_batch_list_row_dto.g.dart';

/// LearnerBatchListRowDto
///
/// Properties:
/// * [batchId]
/// * [createdAt]
/// * [createdByName]
/// * [state]
/// * [counts]
@BuiltValue()
abstract class LearnerBatchListRowDto
    implements Built<LearnerBatchListRowDto, LearnerBatchListRowDtoBuilder> {
  @BuiltValueField(wireName: r'batch_id')
  String get batchId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'created_by_name')
  String get createdByName;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'counts')
  LearnerBatchListCountsDto get counts;

  LearnerBatchListRowDto._();

  factory LearnerBatchListRowDto(
          [void updates(LearnerBatchListRowDtoBuilder b)]) =
      _$LearnerBatchListRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerBatchListRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerBatchListRowDto> get serializer =>
      _$LearnerBatchListRowDtoSerializer();
}

class _$LearnerBatchListRowDtoSerializer
    implements PrimitiveSerializer<LearnerBatchListRowDto> {
  @override
  final Iterable<Type> types = const [
    LearnerBatchListRowDto,
    _$LearnerBatchListRowDto
  ];

  @override
  final String wireName = r'LearnerBatchListRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerBatchListRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'batch_id';
    yield serializers.serialize(
      object.batchId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'created_by_name';
    yield serializers.serialize(
      object.createdByName,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'counts';
    yield serializers.serialize(
      object.counts,
      specifiedType: const FullType(LearnerBatchListCountsDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerBatchListRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required LearnerBatchListRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'batch_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.batchId = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'created_by_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.createdByName = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.state = valueDes;
          break;
        case r'counts':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LearnerBatchListCountsDto),
          ) as LearnerBatchListCountsDto;
          result.counts.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerBatchListRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerBatchListRowDtoBuilder();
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
